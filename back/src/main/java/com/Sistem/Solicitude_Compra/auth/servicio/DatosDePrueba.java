package com.Sistem.Solicitude_Compra.auth.servicio;

import com.Sistem.Solicitude_Compra.auth.dominio.Sector;
import com.Sistem.Solicitude_Compra.auth.dominio.Usuario;
import com.Sistem.Solicitude_Compra.auth.repositorio.SectorRepository;
import com.Sistem.Solicitude_Compra.auth.repositorio.UsuarioRepository;
import com.Sistem.Solicitude_Compra.compartido.tipos.Rol;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Crea sectores y los usuarios de prueba (uno por rol, dos Encargados) para desarrollo y para la demo. No es una migración porque las migraciones también
 * corren en producción. Solo corre con DATOS_PRUEBA=true y si todavía no hay usuarios.
 */
@Component
@ConditionalOnProperty(name = "app.datos-prueba", havingValue = "true")
public class DatosDePrueba implements CommandLineRunner {

    private static final List<String> SECTORES = List.of(
            "Recursos Humanos", "Compras", "Administración", "Sistemas", "Gerencia General");

    private final UsuarioRepository usuarios;
    private final SectorRepository sectores;
    private final PasswordEncoder encoder;
    private final String password;
    private final Environment entorno;

    public DatosDePrueba(UsuarioRepository usuarios, SectorRepository sectores, PasswordEncoder encoder,
                         @Value("${app.datos-prueba-password}") String password, Environment entorno) {
        this.usuarios = usuarios;
        this.sectores = sectores;
        this.encoder = encoder;
        this.password = password;
        this.entorno = entorno;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (usuarios.count() > 0) {
            return;
        }
        if (password == null || password.length() < 8) {
            throw new IllegalStateException("DATOS_PRUEBA=true necesita DATOS_PRUEBA_PASSWORD de 8 caracteres o más");
        }
        Map<String, Sector> porNombre = new HashMap<>();
        for (String nombre : SECTORES) {
            Sector s = sectores.findAll().stream().filter(x -> x.getNombre().equalsIgnoreCase(nombre))
                    .findFirst().orElseGet(() -> {
                        Sector nuevo = new Sector();
                        nuevo.setNombre(nombre);
                        return sectores.save(nuevo);
                    });
            porNombre.put(nombre, s);
        }
        crear("solicitante", "Solicitante de prueba", porNombre.get("Recursos Humanos"), Rol.SOLICITANTE);
        crear("encargado", "Encargado de prueba", porNombre.get("Compras"), Rol.ENCARGADO);
        // Un segundo Encargado: para reasignar y para que dos quieran tomar el mismo ítem.
        crear("encargado2", "Segundo Encargado de prueba", porNombre.get("Compras"), Rol.ENCARGADO);
        crear("admin", "Admin de prueba", porNombre.get("Administración"), Rol.ADMIN);
        crear("supervisor", "Supervisor de prueba", porNombre.get("Administración"), Rol.SUPERVISOR);
        // Aprobador del paso de sector: es un usuario común de Gerencia General.
        crear("gg", "Gerencia General de prueba", porNombre.get("Gerencia General"), Rol.SOLICITANTE);
    }

    /**
     * El mail sale de app.datos-prueba-emails.* (EMAIL_SOLICITANTE, etc.) y el nombre de app.datos-prueba-nombres.*
     * (NOMBRE_SOLICITANTE, etc.). Si falta o está vacío, queda el de prueba.
     */
    private String valor(String propiedad, String porDefecto) {
        String v = entorno.getProperty(propiedad);
        return v == null || v.isBlank() ? porDefecto : v.trim();
    }

    private void crear(String usuario, String nombrePorDefecto, Sector sector, Rol rol) {
        Usuario u = new Usuario();
        u.setEmail(valor("app.datos-prueba-emails." + usuario, usuario + "@test.com"));
        u.setNombre(valor("app.datos-prueba-nombres." + usuario, nombrePorDefecto));
        u.setSector(sector);
        u.setRol(rol);
        u.setPasswordHash(encoder.encode(password));
        usuarios.save(u);
    }
}
