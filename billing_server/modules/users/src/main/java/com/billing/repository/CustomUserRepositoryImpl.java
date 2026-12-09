package com.billing.repository;

import com.billing.domain.User;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class CustomUserRepositoryImpl implements CustomUserRepository {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public User login(String userName, String password, Long branchId) {
        User user;
        if (branchId == null) {
            user = userRepository.findByUserNameAndIsActive(userName, 1)
                    .orElseThrow(() -> new RuntimeException("Invalid Credentials"));
        } else {
            user = userRepository.findByUserNameAndBranchIdAndIsActive(userName, branchId, 1)
                    .orElseGet(() -> userRepository.findByUserNameAndIsActive(userName, 1)
                            .filter(found -> found.getBranchId() == null || branchId.equals(found.getBranchId()))
                            .orElseThrow(() -> new RuntimeException("Invalid Credentials")));
        }
        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new RuntimeException("Invalid Credentials");
        }
        return user;
    }
}
