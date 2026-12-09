package com.billing.pos.dto;

import lombok.Data;

@Data
public class BillingOptionsData {
    private Integer discPer;
    private Boolean canBillWithoutStock;
    /** 1 = type (barcode/search), 2 = select (cafe/restaurant menu) */
    private Integer billingType;
    /** 1 = price can be changed on billing screen */
    private Integer isEditablePrice;
    /** 1 = Tax bill option on billing, default checked */
    private Integer isTax;
    /** 1 = Commission option on billing */
    private Integer isEnableCommission;
    /** 1 = loyalty points on billing */
    private Integer isLoyalty;
    private Double loyaltyPercent;
}
