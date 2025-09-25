// main.js - Archivo principal que importa y coordina los módulos

import * as DB from './db.js';
import * as Auth from './auth.js';
import * as UI from './ui.js';
import * as Utils from './utils.js';

// Exportar módulos al ámbito global para que estén disponibles en HTML
window.DB = DB;
window.Auth = Auth;
window.UI = UI;
window.Utils = Utils;

// Variables globales
export let currentUser = null;
export let currentInventario = null;
export let editingId = null;
export let inventarios = [];
export let productos = [];
export let userToManagePassword = null;
let debouncedRenderInventarios;

// Constantes moved from previous script for initial users
export const INITIAL_USERS = [
  { username: 'Jcastellanos', password: '30042000', role: 'admin' },
  { username: 'Andrea', password: '1234', role: 'user' },
  { username: 'Gabriela', password: '5678', role: 'user' }
];

// Función para actualizar el currentUser global
export function setCurrentUser(user) {
  currentUser = user;
}

// Función para actualizar el currentInventario global
export function setCurrentInventario(inventario) {
  currentInventario = inventario;
}

// Función para actualizar el editingId global
export function setEditingId(id) {
  editingId = id;
}

// Función para actualizar la lista global de inventarios
export function setInventarios(newInventarios) {
  inventarios = newInventarios;
}

// Función para actualizar la lista global de productos
export function setProductos(newProductos) {
  productos = newProductos;
}

// Función para actualizar el userToManagePassword global
export function setUserToManagePassword(username) {
  userToManagePassword = username;
}

// Inicialización de la aplicación
window.onload = async function() {
  try {
    await DB.initDB();
    
    // Declarar la variable aquí
    const debouncedRenderInventarios = Utils.debounce(() => {
      UI.renderInventariosTable();
    }, 500);
    
    // Verificar sesión activa
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
      currentUser = JSON.parse(savedUser);
      if (currentUser.role === 'admin') {
        UI.showAdminPanel();
      } else {
        UI.showUserPanel();
        document.getElementById("usernameDisplay").textContent = currentUser.username;
      }
    }
  } catch (error) {
    console.error("Error inicializando la aplicación:", error);
    UI.showError("Error al iniciar la aplicación.");
  }
};

// Cerrar sesión al cerrar pestaña/ventana
window.addEventListener('beforeunload', function() {
  if (currentUser) {
    localStorage.removeItem('currentUser');
  }
});