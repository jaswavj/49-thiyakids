package com.billing.master.dto;

import lombok.Data;

@Data
public class ProductOptionData {
    private Long id;
    private String name;
    private String code;
    private Long categoryId;
    private Long brandId;
}
