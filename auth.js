// auth.js - Lógica de autenticación

import * as DB from './db.js';
import * as UI from './ui.js';
import * as Utils from './utils.js';
import * as Main from './main.js'; // Importa main para acceder a variables globales

// IMPORTANTE: Esta línea hace que CryptoJS sea accesible dentro de este módulo.
const CryptoJS = window.CryptoJS; 

// Función para hashear contraseñas
export function hashPassword(password) {
  return CryptoJS.SHA256(password).toString();
}

// Función de login
export async function login() {
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();
  const spinner = document.getElementById('loginSpinner');
  const loginBtn = document.querySelector('.login-btn');
  const startTime = Date.now(); // 👈 Tiempo inicial para el timeout mínimo

  spinner.style.display = 'flex';
  loginBtn.disabled = true;
  UI.showError("");

  if (!username || !password) {
    UI.showError("Complete todos los campos.");
    hideSpinner(); // 👈 Función reutilizable
    return;
  }

  try {
    const user = await DB.getUsuario(username);
    // Simulamos un tiempo mínimo de carga (1 segundo) para mejor UX
    const minLoadTime = 1000 - (Date.now() - startTime);
    if (minLoadTime > 0) await new Promise(resolve => setTimeout(resolve, minLoadTime));

if (user?.password === hashPassword(password)) {
  Main.setCurrentUser(user);
  localStorage.setItem('currentUser', JSON.stringify(user));
  UI.showNotification(`Bienvenido ${user.username}`, 'success');

  if (user.role === 'admin') {
    UI.showAdminPanel(); // 👈 Redirige a panel de admin
  } else {
    UI.showUserPanel(); // 👈 Redirige a panel de usuario
    document.getElementById("usernameDisplay").textContent = user.username;
  }
} else {
  UI.showError("Usuario o contraseña incorrectos.");
}
  } catch (error) {
    UI.showError("Error al iniciar sesión.");
  } finally {
    hideSpinner();
  }
}

// Función auxiliar para ocultar spinner y rehabilitar botón
function hideSpinner() {
  document.getElementById('loginSpinner').style.display = 'none';
  document.querySelector('.login-btn').disabled = false;
}

// Logout
export function logout() {
  UI.showConfirm("¿Está seguro que desea cerrar sesión?", () => {
    Main.setCurrentUser(null);
    localStorage.removeItem('currentUser');
    UI.showNotification("Sesión cerrada con éxito.", "success");

    document.getElementById("loginContainer").style.display = "block";
    document.getElementById("adminPanel").style.display = "none";
    document.getElementById("userPanel").style.display = "none";

    document.getElementById("username").value = "";
    document.getElementById("password").value = "";
  });
}

// Agregar nuevo usuario (admin)
export async function agregarUsuario() {
  const username = document.getElementById("newUsername").value.trim();
  const password = document.getElementById("newPassword").value.trim();
  const role = document.getElementById("newUserRole").value;

  if (!username || !password) {
    UI.showNotification("Complete todos los campos.", "error");
    return;
  }

  if (!Utils.checkPasswordStrength('newPassword', 'passwordStrengthBar', 'reqLength', 'reqUpper', 'reqNumber', 'reqSpecial')) {
    UI.showNotification("La contraseña no cumple con los requisitos mínimos.", "error");
    return;
  }

  try {
    await DB.addUsuario({
      username,
      password: hashPassword(password),
      role
    });

    UI.showNotification("Usuario agregado con éxito!", "success");
    document.getElementById("newUsername").value = "";
    document.getElementById("newPassword").value = "";
    // Resetear visualización de fortaleza
    Utils.checkPasswordStrength('newPassword', 'passwordStrengthBar', 'reqLength', 'reqUpper', 'reqNumber', 'reqSpecial');
    await UI.renderUsuariosTable(); // Volver a renderizar la tabla de usuarios
  } catch (error) {
    UI.showNotification("Error: " + error, "error");
  }
}

// Restablecer contraseña desde el admin
export async function resetUserPassword() {
  const username = document.getElementById("selectedUserForPass").value;
  const newPassword = document.getElementById("newPasswordForUser").value;

  if (!newPassword) {
    UI.showNotification("Ingrese una nueva contraseña", "error");
    return;
  }

  if (!Utils.checkPasswordStrength('newPasswordForUser', 'passwordStrengthBarForManagement', 'reqLengthForManagement', 'reqUpperForManagement', 'reqNumberForManagement', 'reqSpecialForManagement')) {
    UI.showNotification("La nueva contraseña no cumple con los requisitos mínimos", "error");
    return;
  }

  try {
    const user = await DB.getUsuario(username);

    if (!user) {
      UI.showNotification("Usuario no encontrado", "error");
      return;
    }

    user.password = hashPassword(newPassword);
    await DB.updateUsuario(user);

    UI.showNotification(`Contraseña de ${username} actualizada con éxito.`, "success");
    UI.cerrarModal('passwordManagementModal');
    Main.setUserToManagePassword(null);
  } catch (error) {
    console.error("Error al restablecer contraseña:", error);
    UI.showNotification("Error al restablecer la contraseña.", "error");
  }
}

// Eliminar usuario (admin)
export async function eliminarUsuario(username) {
  UI.showConfirm(`¿Está seguro de eliminar al usuario ${username}? Esta acción eliminará también todos sus inventarios y productos asociados.`, async () => {
    try {
      await DB.deleteUsuario(username);

      UI.showNotification("Usuario eliminado con éxito.", "success");
      await UI.showAdminPanel(); // Recargar el panel de admin
    } catch (error) {
      console.error("Error eliminando usuario:", error);
      UI.showNotification("Error al eliminar el usuario: " + error, "error");
    }
  });
}

// Cambiar contraseña de usuario logueado (perfil)
export async function changePassword() {
  const oldPassword = document.getElementById("oldPassword").value.trim();
  const newPassword = document.getElementById("newPasswordProfile").value.trim();

  if (!oldPassword || !newPassword) {
    UI.showNotification("Por favor, complete ambos campos de contraseña.", "error");
    return;
  }

  if (!Utils.checkPasswordStrength('newPasswordProfile', 'passwordStrengthBarProfile', 'reqLengthProfile', 'reqUpperProfile', 'reqNumberProfile', 'reqSpecialProfile')) {
    UI.showNotification("La nueva contraseña no cumple con los requisitos mínimos.", "error");
    return;
  }

  try {
    const currentUser = Main.currentUser;
    if (!currentUser) {
      UI.showNotification("No hay usuario logueado.", "error");
      return;
    }

    // Verificar contraseña antigua
    if (currentUser.password !== hashPassword(oldPassword)) {
      UI.showNotification("Contraseña antigua incorrecta.", "error");
      return;
    }

    // Actualizar contraseña
    currentUser.password = hashPassword(newPassword);
    await DB.updateUsuario(currentUser);

    // Actualizar localStorage también
    localStorage.setItem('currentUser', JSON.stringify(currentUser));

    UI.showNotification("Contraseña actualizada con éxito.", "success");
    document.getElementById("oldPassword").value = "";
    document.getElementById("newPasswordProfile").value = "";
    // Resetear visualización de fortaleza
    Utils.checkPasswordStrength('newPasswordProfile', 'passwordStrengthBarProfile', 'reqLengthProfile', 'reqUpperProfile', 'reqNumberProfile', 'reqSpecialProfile');
  } catch (error) {
    console.error("Error al cambiar contraseña:", error);
    UI.showNotification("Error al cambiar la contraseña.", "error");
  }
}