package com.billing.branch;

import com.billing.data.AppUser;
import com.billing.filters.AppContext;
import org.springframework.jdbc.core.JdbcTemplate;

public final class BranchScope {

    private BranchScope() {
    }

    public static long requireId() {
        AppUser user = AppContext.get();
        if (user == null || user.getBranchId() == null) {
            throw new RuntimeException("Branch is required");
        }
        return user.getBranchId();
    }

    public static String and() {
        return and("");
    }

    public static String and(String alias) {
        String col = alias == null || alias.isBlank() ? "branch_id" : alias + ".branch_id";
        return " AND " + col + " = " + requireId() + " ";
    }

    public static boolean owns(JdbcTemplate jdbc, String table, Long id) {
        if (id == null || id <= 0 || table == null || table.isBlank()) {
            return false;
        }
        Integer n = jdbc.queryForObject(
                "SELECT COUNT(*) FROM `" + table + "` WHERE id = ? AND branch_id = ?",
                Integer.class,
                id,
                requireId()
        );
        return n != null && n > 0;
    }

    public static void requireOwned(JdbcTemplate jdbc, String table, Long id, String message) {
        if (!owns(jdbc, table, id)) {
            throw new RuntimeException(message);
        }
    }
}
