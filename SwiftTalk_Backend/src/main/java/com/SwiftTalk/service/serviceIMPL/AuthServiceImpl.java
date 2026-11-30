package com.SwiftTalk.service.serviceIMPL;

import java.util.Locale;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.SwiftTalk.dto.LoginRequest;
import com.SwiftTalk.dto.LoginResponse;
import com.SwiftTalk.dto.SignupRequest;
import com.SwiftTalk.entity.User;
import com.SwiftTalk.repository.UserRepository;
import com.SwiftTalk.security.JwtTokenProvider;
import com.SwiftTalk.service.AuthService;

@Service
public class AuthServiceImpl implements AuthService {

    private static final int MIN_PASSWORD_LENGTH = 6;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Override
    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(clean(request.getEmail()).toLowerCase(Locale.ROOT))
                .orElseThrow(this::badCredentials);
        if (request.getPassword() == null || !passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw badCredentials();
        }
        return loginResponse(user);
    }

    @Override
    public LoginResponse signup(SignupRequest request) {
        String username = clean(request.getUsername());
        String email = clean(request.getEmail()).toLowerCase(Locale.ROOT);
        String phone = clean(request.getPhoneNumber());
        String password = request.getPassword();

        if (username.isEmpty() || email.isEmpty() || phone.isEmpty()) {
            throw rejected(HttpStatus.BAD_REQUEST, "Fill in every field.");
        }
        if (password == null || password.length() < MIN_PASSWORD_LENGTH) {
            throw rejected(HttpStatus.BAD_REQUEST, "Use a password with at least 6 characters.");
        }
        if (userRepository.existsByEmail(email)) {
            throw rejected(HttpStatus.CONFLICT, "This email is already registered.");
        }
        if (userRepository.existsByUsername(username)) {
            throw rejected(HttpStatus.CONFLICT, "This username is already taken.");
        }
        if (userRepository.existsByPhoneNumber(phone)) {
            throw rejected(HttpStatus.CONFLICT, "This phone number is already in use.");
        }

        User user = User.builder()
                .username(username)
                .email(email)
                .phoneNumber(phone)
                .password(passwordEncoder.encode(password))
                .isOnline(false)
                .build();
        return loginResponse(userRepository.save(user));
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }

    private ResponseStatusException badCredentials() {
        return rejected(HttpStatus.UNAUTHORIZED, "Incorrect email or password.");
    }

    private ResponseStatusException rejected(HttpStatus status, String reason) {
        return new ResponseStatusException(status, reason);
    }

    private LoginResponse loginResponse(User user) {
        String token = jwtTokenProvider.generateToken(user.getId());
        return new LoginResponse(token, user.getUsername(), user.getId());
    }
}
