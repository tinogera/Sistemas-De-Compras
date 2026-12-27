package com.Sistem.Solicitude_Compra.auth.web;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// Límites de largo: BCrypt solo usa 72 bytes y un body gigante no debería llegar a hashearse.
public record LoginRequest(@NotBlank @Email @Size(max = 255) String email, @NotBlank @Size(max = 72) String password) {
}
