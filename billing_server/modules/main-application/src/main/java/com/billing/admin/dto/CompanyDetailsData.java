package com.billing.admin.dto;

import lombok.Data;

@Data
public class CompanyDetailsData {
    private Long id;
    private String branchCode;
    private String shopName;
    private String address;
    private String gstin;
    private Integer printType;
    private Integer thermalPrintType;
    private Integer thermalTxtFile;
    private Integer billingType;
    private Integer isEditablePrice;
    /** 1 = show Tax bill on billing (default checked) and GST fields */
    private Integer isTax;
    /** 1 = show Commission option on billing and related fields */
    private Integer isEnableCommission;
    /** 1 = credit loyalty % of bill total to the customer */
    private Integer isLoyalty;
    /** Percent of bill total credited as loyalty (e.g. 5 = ₹5 on a ₹100 bill) */
    private Double loyaltyPercent;
    private String printerName;
    private String bankDetails;
    private String barcodePrinter;
    private Integer barcodePerRow;
    private Integer barcodeWidthMm;
    private Integer barcodeHeightMm;
}
