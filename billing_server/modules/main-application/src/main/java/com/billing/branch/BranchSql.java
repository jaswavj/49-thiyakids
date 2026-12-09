package com.billing.branch;

import com.billing.data.AppUser;
import com.billing.filters.AppContext;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class BranchSql {

    private static final Set<String> SKIP = Set.of(
            "heading", "company_details", "user_modules", "bill_type",
            "special_permission", "user_permission", "user_special_permission"
    );

    private static final Set<String> TABLES = Set.of(
            "attender", "configure_bank_details", "configure_payment_type", "credit_days",
            "customer_account", "customers", "customers_exchange_point", "customers_loyalty_point", "daybook_opening_balance",
            "expense_entry", "expense_type", "gstin", "order_tables", "pro_bill_exchange",
            "prod_batch", "prod_batch_updated", "prod_batch_zero_stock_bill", "prod_bill",
            "prod_bill_cancel", "prod_bill_datechange", "prod_bill_details", "prod_bill_due",
            "prod_bill_due_collection", "prod_bill_edit_log", "prod_bill_payment",
            "prod_bill_payment_mode", "prod_bill_payment_type", "prod_bill_payment_type_change",
            "prod_brands", "prod_category", "prod_cheque_allocation", "prod_cheque_events",
            "prod_cheque_stock", "prod_ledger", "prod_lifecycle", "prod_order", "prod_order_details",
            "prod_product", "prod_product_components", "prod_purchase", "prod_purchase_counter",
            "prod_purchase_details", "prod_purchase_edit_log", "prod_purchase_entry_details_link",
            "prod_purchase_entry_link", "prod_purchase_order_counter", "prod_purchase_request",
            "prod_purchase_request_counter", "prod_purchase_request_details", "prod_purchase_return",
            "prod_purchase_return_details", "prod_purchase_supplier_payment",
            "prod_purchase_supplier_payment_details", "prod_quotation", "prod_quotation_details",
            "prod_stock_adjustment", "prod_stock_totals", "prod_supplier",
            "prod_supplier_cheque_allocation", "prod_supplier_cheque_events",
            "prod_supplier_cheque_stock", "prod_supplier_due", "prod_units", "sales_area",
            "sales_man", "supplier_account", "users"
    );

    private static final Pattern INSERT = Pattern.compile(
            "(?i)^\\s*insert\\s+into\\s+`?(\\w+)`?\\s*\\("
    );
    private static final Pattern VALUES = Pattern.compile("(?i)\\bvalues\\s*\\(");
    private static final Pattern UPDATE = Pattern.compile(
            "(?i)^\\s*(?:update|delete\\s+from)\\s+`?(?<table>\\w+)`?(?:\\s+(?:as\\s+)?(?<alias>\\w+))?"
    );
    private static final Pattern TABLE = Pattern.compile(
            "(?i)(?:(?<outer>left|right|full)\\s+(?:outer\\s+)?join|(?:inner\\s+)?join|from)\\s+`?(?<table>\\w+)`?(?:\\s+(?:as\\s+)?(?<alias>\\w+))?"
    );
    private static final Set<String> NOT_ALIAS = Set.of(
            "where", "join", "left", "right", "inner", "outer", "cross", "on", "set",
            "order", "group", "limit", "having", "union", "values", "into", "force",
            "use", "straight_join", "natural"
    );

    private BranchSql() {
    }

    public static Set<String> tables() {
        return TABLES;
    }

    public static String rewrite(String sql) {
        if (sql == null || sql.isBlank()) {
            return sql;
        }
        AppUser user = AppContext.get();
        if (user == null || user.getBranchId() == null) {
            return sql;
        }
        String trimmed = sql.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.startsWith("alter") || lower.startsWith("create") || lower.startsWith("drop")
                || lower.startsWith("set ") || lower.contains("information_schema")) {
            return sql;
        }
        long branchId = user.getBranchId();
        if (lower.startsWith("insert")) {
            return rewriteInsert(trimmed, branchId);
        }
        return rewriteNested(trimmed, branchId);
    }

    private static String rewriteInsert(String sql, long branchId) {
        Matcher ins = INSERT.matcher(sql);
        if (!ins.find()) {
            return sql;
        }
        String table = ins.group(1).toLowerCase(Locale.ROOT);
        if (!TABLES.contains(table) || SKIP.contains(table)) {
            return sql;
        }
        Matcher val = VALUES.matcher(sql);
        if (!val.find()) {
            return sql;
        }
        String columns = sql.substring(ins.end() - 1, val.start()).toLowerCase(Locale.ROOT);
        if (columns.contains("branch_id")) {
            return sql;
        }
        int colParen = ins.end() - 1;
        int valParen = val.end() - 1;
        return sql.substring(0, colParen + 1)
                + "branch_id, "
                + sql.substring(colParen + 1, valParen + 1)
                + branchId + ", "
                + sql.substring(valParen + 1);
    }

    private static String rewriteNested(String sql, long branchId) {
        StringBuilder out = new StringBuilder();
        int i = 0;
        while (i < sql.length()) {
            int open = sql.indexOf('(', i);
            if (open < 0) {
                out.append(sql.substring(i));
                break;
            }
            out.append(sql, i, open + 1);
            int close = matchingParen(sql, open);
            if (close < 0) {
                out.append(sql.substring(open + 1));
                break;
            }
            out.append(rewriteNested(sql.substring(open + 1, close), branchId));
            out.append(')');
            i = close + 1;
        }
        return applyOuterFilters(out.toString(), branchId);
    }

    private static int matchingParen(String sql, int open) {
        int depth = 0;
        for (int i = open; i < sql.length(); i++) {
            char c = sql.charAt(i);
            if (c == '(') {
                depth++;
            } else if (c == ')') {
                depth--;
                if (depth == 0) {
                    return i;
                }
            }
        }
        return -1;
    }

    private static String applyOuterFilters(String sql, long branchId) {
        List<TableRef> refs = outerRefs(sql);
        if (refs.isEmpty()) {
            return sql;
        }
        String lower = sql.toLowerCase(Locale.ROOT);
        StringBuilder extra = new StringBuilder();
        for (TableRef ref : refs) {
            if (alreadyFiltered(lower, ref, refs.size() == 1)) {
                continue;
            }
            extra.append(" AND ").append(ref.clause(branchId));
        }
        if (extra.isEmpty()) {
            return sql;
        }
        int cut = firstKeyword(sql, " order by ", " group by ", " limit ", " having ", " union ", " for update");
        String head = cut < 0 ? sql : sql.substring(0, cut);
        String tail = cut < 0 ? "" : sql.substring(cut);
        if (Pattern.compile("(?i)\\bwhere\\b").matcher(head).find()) {
            return head + extra + tail;
        }
        return head + " WHERE" + extra.substring(4) + tail;
    }

    private static boolean alreadyFiltered(String lower, TableRef ref, boolean singleTable) {
        if (lower.contains(ref.alias.toLowerCase(Locale.ROOT) + ".branch_id")) {
            return true;
        }
        return singleTable && Pattern.compile("(?i)\\bbranch_id\\b").matcher(lower).find();
    }

    private static List<TableRef> outerRefs(String sql) {
        List<TableRef> refs = new ArrayList<>();
        Matcher upd = UPDATE.matcher(sql);
        if (upd.find() && parenDepth(sql, upd.start()) == 0) {
            TableRef ref = ref(upd.group("table"), upd.group("alias"), false);
            if (ref != null) {
                refs.add(ref);
            }
        }
        Matcher m = TABLE.matcher(sql);
        while (m.find()) {
            if (parenDepth(sql, m.start()) != 0) {
                continue;
            }
            TableRef ref = ref(m.group("table"), m.group("alias"), m.group("outer") != null);
            if (ref != null) {
                refs.add(ref);
            }
        }
        return refs;
    }

    private static int parenDepth(String sql, int at) {
        int depth = 0;
        for (int i = 0; i < at && i < sql.length(); i++) {
            char c = sql.charAt(i);
            if (c == '(') {
                depth++;
            } else if (c == ')') {
                depth--;
            }
        }
        return depth;
    }

    private static TableRef ref(String table, String alias, boolean outerJoin) {
        if (table == null) {
            return null;
        }
        String t = table.toLowerCase(Locale.ROOT);
        if (!TABLES.contains(t) || SKIP.contains(t)) {
            return null;
        }
        String a = alias == null ? t : alias;
        if (NOT_ALIAS.contains(a.toLowerCase(Locale.ROOT))) {
            a = t;
        }
        return new TableRef(a, outerJoin);
    }

    private static int firstKeyword(String sql, String... keys) {
        String lower = sql.toLowerCase(Locale.ROOT);
        int min = -1;
        for (String key : keys) {
            int at = lower.indexOf(key);
            if (at >= 0 && (min < 0 || at < min)) {
                min = at;
            }
        }
        return min;
    }

    private record TableRef(String alias, boolean outerJoin) {
        private String clause(long branchId) {
            if (outerJoin) {
                return "(" + alias + ".branch_id = " + branchId + " OR " + alias + ".branch_id IS NULL)";
            }
            return alias + ".branch_id = " + branchId;
        }
    }
}
