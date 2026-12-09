package com.billing.controllers;

import com.billing.branch.BranchLoginService;
import com.billing.core.response.ResponseDO;
import com.billing.data.AppUser;
import com.billing.domain.User;
import com.billing.dtos.UserDTO;
import com.billing.core.license.LicenseValidator;
import com.billing.model.AuthModel;
import com.billing.security.PlatformSecurityContext;
import com.billing.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1")
public class UserController {

    private final AuthService authService;
    private final PlatformSecurityContext platformSecurityContext;
    private final LicenseValidator licenseValidator;
    private final BranchLoginService branchLoginService;

    @GetMapping("/login-options")
    public ResponseDO loginOptions() {
        ResponseDO responseDO = new ResponseDO();
        responseDO.setSuccess(true);
        responseDO.setData(branchLoginService.loginOptions());
        return responseDO;
    }

    @PostMapping("/login")
    public ResponseDO doLogin(@RequestBody AuthModel authModel) {
        authModel.setBranchId(branchLoginService.resolveForLogin(authModel.getBranchCode()));
        ResponseDO response = this.authService.doLogin(authModel);
        if (response.getData() instanceof UserDTO userDTO) {
            branchLoginService.attach(userDTO, userDTO.getBranchId());
        }
        return response;
    }

    @GetMapping("/getLoginUser")
    public ResponseDO getLoginUser(@RequestHeader(HttpHeaders.AUTHORIZATION) String token) {
        if (this.licenseValidator != null) {
            this.licenseValidator.validateForLogin();
        }
        AppUser appUser = this.platformSecurityContext.authenticateUser();
        User user = appUser.getUser();
        UserDTO userDTO = user.to();
        userDTO.setModuleIds(authService.moduleIds(user.getId()));
        branchLoginService.attach(userDTO, appUser.getBranchId() != null ? appUser.getBranchId() : user.getBranchId());
        if (token != null && token.startsWith("Bearer ")) {
            userDTO.setAccessToken(token.substring("Bearer ".length()));
        }
        ResponseDO responseDO = new ResponseDO();
        responseDO.setSuccess(true);
        responseDO.setData(userDTO);
        return responseDO;
    }
}
