package com.billing.pos;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

/**
 * Sends ESC/POS bytes through Winspool RAW on Windows.
 * Payload is written to a temp file so large receipts (logo) are not lost
 * on the PowerShell command line.
 */
public final class WinspoolRawPrinter {

    private static final String SCRIPT = """
            param(
              [Parameter(Mandatory=$true)][string]$Printer,
              [Parameter(Mandatory=$true)][string]$FilePath
            )
            $ErrorActionPreference = 'Stop'
            if (-not ('JasxRawPrint' -as [type])) {
              Add-Type @"
            using System;
            using System.Runtime.InteropServices;
            public class JasxRawPrint {
              [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
              public class DOCINFO {
                [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
                [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
                [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
              }
              [DllImport("winspool.drv", CharSet = CharSet.Unicode, ExactSpelling = false, SetLastError = true)]
              public static extern bool OpenPrinter(string pPrinterName, out IntPtr hPrinter, IntPtr pDefault);
              [DllImport("winspool.drv", SetLastError = true)]
              public static extern bool ClosePrinter(IntPtr hPrinter);
              [DllImport("winspool.drv", EntryPoint = "StartDocPrinterW", CharSet = CharSet.Unicode, SetLastError = true)]
              public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFO di);
              [DllImport("winspool.drv", SetLastError = true)]
              public static extern bool EndDocPrinter(IntPtr hPrinter);
              [DllImport("winspool.drv", SetLastError = true)]
              public static extern bool StartPagePrinter(IntPtr hPrinter);
              [DllImport("winspool.drv", SetLastError = true)]
              public static extern bool EndPagePrinter(IntPtr hPrinter);
              [DllImport("winspool.drv", SetLastError = true)]
              public static extern bool WritePrinter(IntPtr hPrinter, byte[] pBytes, int dwCount, out int dwWritten);
            }
            "@
            }
            $h = [IntPtr]::Zero
            if (-not [JasxRawPrint]::OpenPrinter($Printer, [ref]$h, [IntPtr]::Zero)) { exit 2 }
            $di = New-Object JasxRawPrint+DOCINFO
            $di.pDocName = 'JASXBILL'
            $di.pOutputFile = $null
            $di.pDataType = 'RAW'
            if (-not [JasxRawPrint]::StartDocPrinter($h, 1, $di)) { [JasxRawPrint]::ClosePrinter($h); exit 3 }
            [JasxRawPrint]::StartPagePrinter($h) | Out-Null
            $bytes = [System.IO.File]::ReadAllBytes($FilePath)
            $offset = 0
            $ok = $true
            $writtenTotal = 0
            while ($offset -lt $bytes.Length) {
              $n = [Math]::Min(32768, $bytes.Length - $offset)
              $chunk = New-Object byte[] $n
              [Array]::Copy($bytes, $offset, $chunk, 0, $n)
              $written = 0
              if (-not [JasxRawPrint]::WritePrinter($h, $chunk, $chunk.Length, [ref]$written)) { $ok = $false; break }
              $writtenTotal += $written
              $offset += $n
            }
            [JasxRawPrint]::EndPagePrinter($h) | Out-Null
            [JasxRawPrint]::EndDocPrinter($h) | Out-Null
            [JasxRawPrint]::ClosePrinter($h) | Out-Null
            if (-not $ok -or $writtenTotal -le 0) { exit 4 }
            exit 0
            """;

    private WinspoolRawPrinter() {
    }

    public static boolean isWindows() {
        return System.getProperty("os.name", "").toLowerCase().contains("win");
    }

    public static boolean print(String printerName, byte[] data) {
        if (!isWindows() || printerName == null || printerName.isBlank() || data == null || data.length == 0) {
            return false;
        }
        Path bin = null;
        Path ps1 = null;
        try {
            bin = Files.createTempFile("jasx-raw-", ".bin");
            ps1 = Files.createTempFile("jasx-raw-", ".ps1");
            Files.write(bin, data);
            Files.writeString(ps1, SCRIPT, StandardCharsets.UTF_8);
            Process process = new ProcessBuilder(
                    "powershell.exe",
                    "-NoProfile",
                    "-NonInteractive",
                    "-ExecutionPolicy", "Bypass",
                    "-File", ps1.toAbsolutePath().toString(),
                    "-Printer", printerName.trim(),
                    "-FilePath", bin.toAbsolutePath().toString()
            ).redirectErrorStream(true).start();
            boolean finished = process.waitFor(40, TimeUnit.SECONDS);
            return finished && process.exitValue() == 0;
        } catch (Exception ignored) {
            return false;
        } finally {
            deleteQuietly(bin);
            deleteQuietly(ps1);
        }
    }

    private static void deleteQuietly(Path path) {
        if (path == null) {
            return;
        }
        try {
            Files.deleteIfExists(path);
        } catch (Exception ignored) {
            // temp cleanup
        }
    }
}
