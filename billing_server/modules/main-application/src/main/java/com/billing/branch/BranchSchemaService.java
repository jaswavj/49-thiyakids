package com.billing.branch;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class BranchSchemaService {

    private final JdbcTemplate jdbcTemplate;

    @PostConstruct
    public void init() {
        try {
            addCompanyColumn("branch_code", "VARCHAR(64) NULL");
            jdbcTemplate.update(
                    "UPDATE company_details SET branch_code = 'MAIN' "
                            + "WHERE id = (SELECT id FROM (SELECT MIN(id) AS id FROM company_details) t) "
                            + "AND (branch_code IS NULL OR TRIM(branch_code) = '')"
            );
            jdbcTemplate.update(
                    "UPDATE company_details SET branch_code = CONCAT('BR', id) "
                            + "WHERE branch_code IS NULL OR TRIM(branch_code) = ''"
            );
            addUsersColumn("is_admin", "INT NOT NULL DEFAULT 0");
            jdbcTemplate.update("UPDATE users SET is_admin = 0 WHERE is_admin IS NULL");
            jdbcTemplate.update("UPDATE users SET is_admin = 1 WHERE LOWER(user_name) = 'admin'");
            Integer admins = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM users WHERE IFNULL(is_admin, 0) = 1",
                    Integer.class
            );
            if (admins == null || admins == 0) {
                jdbcTemplate.update(
                        "UPDATE users SET is_admin = 1 WHERE id = (SELECT id FROM (SELECT MIN(id) AS id FROM users) t)"
                );
            }
            Long defaultBranch = jdbcTemplate.query(
                    "SELECT id FROM company_details ORDER BY id LIMIT 1",
                    rs -> rs.next() ? rs.getLong(1) : null
            );
            if (defaultBranch == null) {
                return;
            }
            for (String table : BranchSql.tables()) {
                addBranchId(table);
                backfillBranchId(table, defaultBranch);
            }
        } catch (Exception ex) {
            log.warn("Could not apply branch schema: {}", ex.getMessage());
        }
    }

    private void addUsersColumn(String name, String definition) {
        Integer n = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = ?",
                Integer.class,
                name
        );
        if (n == null || n == 0) {
            jdbcTemplate.execute("ALTER TABLE users ADD COLUMN " + name + " " + definition);
        }
    }

    private void addCompanyColumn(String name, String definition) {
        Integer n = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'company_details' AND COLUMN_NAME = ?",
                Integer.class,
                name
        );
        if (n == null || n == 0) {
            jdbcTemplate.execute("ALTER TABLE company_details ADD COLUMN " + name + " " + definition);
        }
    }

    private void addBranchId(String table) {
        Integer n = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = 'branch_id'",
                Integer.class,
                table
        );
        if (n != null && n > 0) {
            return;
        }
        Integer exists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?",
                Integer.class,
                table
        );
        if (exists == null || exists == 0) {
            return;
        }
        jdbcTemplate.execute("ALTER TABLE `" + table + "` ADD COLUMN branch_id INT NULL");
    }

    private void backfillBranchId(String table, long defaultBranch) {
        Integer exists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = 'branch_id'",
                Integer.class,
                table
        );
        if (exists == null || exists == 0) {
            return;
        }
        jdbcTemplate.update("UPDATE `" + table + "` SET branch_id = ? WHERE branch_id IS NULL", defaultBranch);
    }
}
