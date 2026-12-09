package com.billing.branch;

import com.billing.data.AppUser;
import com.billing.dtos.UserDTO;
import com.billing.filters.AppContext;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class BranchLoginService {

    private final JdbcTemplate jdbcTemplate;

    public Map<String, Object> loginOptions() {
        int count = countCompanies();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("requireBranchCode", count > 1);
        data.put("branchCount", count);
        return data;
    }

    public long resolveForLogin(String branchCode) {
        int count = countCompanies();
        if (count <= 1) {
            Long id = jdbcTemplate.query(
                    "SELECT id FROM company_details ORDER BY id LIMIT 1",
                    rs -> rs.next() ? rs.getLong(1) : null
            );
            if (id == null) {
                throw new RuntimeException("Company details not found. Save company details first.");
            }
            return id;
        }
        String code = branchCode == null ? "" : branchCode.trim();
        if (code.isEmpty()) {
            throw new RuntimeException("Branch code is required");
        }
        Long id = jdbcTemplate.query(
                "SELECT id FROM company_details WHERE LOWER(TRIM(IFNULL(branch_code,''))) = LOWER(?)",
                rs -> rs.next() ? rs.getLong(1) : null,
                code
        );
        if (id == null) {
            throw new RuntimeException("Invalid branch code");
        }
        return id;
    }

    public long requireId() {
        AppUser user = AppContext.get();
        if (user == null || user.getBranchId() == null) {
            throw new RuntimeException("Branch is required");
        }
        return user.getBranchId();
    }

    public void attach(UserDTO dto, Long branchId) {
        if (dto == null || branchId == null) {
            return;
        }
        dto.setBranchId(branchId);
        jdbcTemplate.query(
                "SELECT IFNULL(branch_code,'') AS branch_code, IFNULL(shop_name,'') AS shop_name FROM company_details WHERE id = ?",
                rs -> {
                    if (rs.next()) {
                        dto.setBranchCode(rs.getString("branch_code"));
                        dto.setShopName(rs.getString("shop_name"));
                    }
                    return null;
                },
                branchId
        );
    }

    private int countCompanies() {
        Integer n = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM company_details", Integer.class);
        return n == null ? 0 : n;
    }
}
