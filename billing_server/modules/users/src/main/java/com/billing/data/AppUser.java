package com.billing.data;

import com.billing.domain.User;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class AppUser {

    private Long id;

    private Long branchId;

    private User user;
}
