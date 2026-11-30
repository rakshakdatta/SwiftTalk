package com.SwiftTalk.service;

import com.SwiftTalk.dto.LoginRequest;
import com.SwiftTalk.dto.LoginResponse;
import com.SwiftTalk.dto.SignupRequest;

public interface AuthService {

    LoginResponse login(LoginRequest request);

    LoginResponse signup(SignupRequest request);
}
