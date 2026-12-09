package com.billing.model;

import lombok.Data;

@Data
public class AuthModel {

    private String userName;

    private String password;

    private String branchCode;

    private Long branchId;
}
