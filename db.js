// db.js - Lógica de IndexedDB

import { INITIAL_USERS } from './main.js'; // Importa los usuarios iniciales
import { hashPassword } from './auth.js'; // Importa la función de hasheo
import { showNotification } from './ui.js'; // Para notificaciones

export let db;

// Inicialización de la base de datos
export async function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('AbarrotesSystemDB', 9); // Versión incrementada a 9

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      if (!db.objectStoreNames.contains('usuarios')) {
        db.createObjectStore('usuarios', { keyPath: 'username' });
      }
      if (!db.objectStoreNames.contains('inventarios')) {
        const store = db.createObjectStore('inventarios', { keyPath: 'id' });
        store.createIndex('byOwner', 'owner');
      }
      if (!db.objectStoreNames.contains('productos')) {
        const store = db.createObjectStore('productos', { keyPath: 'id' });
        store.createIndex('byInventario', 'inventarioId');
      }
    };
    
    request.onsuccess = async (event) => {
      db = event.target.result;
      await checkAndInsertInitialUsers();
      await migrateInventariosWithDates(); // Nueva función para migración
      resolve();
    };

    request.onerror = (event) => {
      console.error("IndexedDB error:", event.target.error);
      reject("Error al abrir la base de datos.");
    };
  });
}

// Función para migrar inventarios existentes añadiendo fechas
async function migrateInventariosWithDates() {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('inventarios', 'readwrite');
    const store = transaction.objectStore('inventarios');
    const request = store.getAll();

    request.onsuccess = async () => {
      const inventarios = request.result;
      const now = new Date().toISOString();

      for (const inv of inventarios) {
        if (!inv.createdAt) {
          inv.createdAt = now;
          inv.lastModified = now;
          await new Promise((res, rej) => {
            const updateRequest = store.put(inv);
            updateRequest.onsuccess = res;
            updateRequest.onerror = rej;
          });
        }
      }
      resolve();
    };

    request.onerror = (event) => reject("Error al migrar inventarios: " + event.target.error);
  });
}

// Función auxiliar para verificar e insertar usuarios iniciales
async function checkAndInsertInitialUsers() {
  return new Promise(async (resolve, reject) => {
    const transaction = db.transaction('usuarios', 'readwrite');
    const store = transaction.objectStore('usuarios');
    const countRequest = store.count();

    countRequest.onsuccess = async () => {
      if (countRequest.result === 0) {
        showNotification("Insertando usuarios iniciales...", "info");
        for (const user of INITIAL_USERS) {
          try {
            // Asegúrate de que hashPassword exista y funcione correctamente
            const hashedPassword = hashPassword(user.password);
            await addUsuario({ ...user, password: hashedPassword });
          } catch (error) {
            console.error("Error al hashear o agregar usuario inicial:", user.username, error);
            // Decide si quieres detener todo o continuar. Aquí continuamos.
          }
        }
        showNotification("Usuarios iniciales insertados.", "success");
      }
      resolve();
    };
    countRequest.onerror = (event) => reject("Error al contar usuarios: " + event.target.error);
  });
}

// Funciones CRUD para Usuarios
export async function addUsuario(user) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('usuarios', 'readwrite');
    const store = transaction.objectStore('usuarios');
    const request = store.add(user);

    request.onsuccess = () => resolve();
    request.onerror = (event) => {
      if (event.target.error.name === 'ConstraintError') {
        reject("El nombre de usuario ya existe.");
      } else {
        reject("Error al agregar usuario: " + event.target.error);
      }
    };
  });
}

export async function getUsuario(username) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('usuarios', 'readonly');
    const store = transaction.objectStore('usuarios');
    const request = store.get(username);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject("Error al obtener usuario.");
  });
}

export async function getAllUsuarios() {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('usuarios', 'readonly');
    const store = transaction.objectStore('usuarios');
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject("Error al obtener todos los usuarios.");
  });
}

export async function updateUsuario(user) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('usuarios', 'readwrite');
    const store = transaction.objectStore('usuarios');
    const request = store.put(user); // put actualiza si existe, añade si no

    request.onsuccess = () => resolve();
    request.onerror = () => reject("Error al actualizar usuario.");
  });
}

export async function deleteUsuario(username) {
  return new Promise(async (resolve, reject) => {
    const transaction = db.transaction(['usuarios', 'inventarios', 'productos'], 'readwrite');
    const userStore = transaction.objectStore('usuarios');
    const inventarioStore = transaction.objectStore('inventarios');
    const productoStore = transaction.objectStore('productos');

    // 1. Eliminar inventarios y productos asociados al usuario
    const inventariosDelUsuario = await new Promise((res, rej) => {
      const index = inventarioStore.index('byOwner');
      const request = index.getAll(IDBKeyRange.only(username));
      request.onsuccess = () => res(request.result);
      request.onerror = () => rej("Error al obtener inventarios del usuario.");
    });

    for (const inv of inventariosDelUsuario) {
      // Eliminar productos de cada inventario
      const productosDelInventario = await new Promise((res, rej) => {
        const index = productoStore.index('byInventario');
        const request = index.getAll(IDBKeyRange.only(inv.id));
        request.onsuccess = () => res(request.result);
        request.onerror = () => rej("Error al obtener productos del inventario.");
      });
      for (const prod of productosDelInventario) {
        productoStore.delete(prod.id);
      }
      // Eliminar el inventario
      inventarioStore.delete(inv.id);
    }

    // 2. Finalmente, eliminar al usuario
    const userRequest = userStore.delete(username);
    userRequest.onsuccess = () => resolve();
    userRequest.onerror = (event) => reject("Error al eliminar usuario: " + event.target.error);
  });
}


// Funciones CRUD para Inventarios
export async function getAllInventarios(owner = null) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('inventarios', 'readonly');
    const store = transaction.objectStore('inventarios');
    
    if (owner) {
      const index = store.index('byOwner');
      const request = index.getAll(IDBKeyRange.only(owner));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject("Error al obtener inventarios.");
    } else {
      // Cuando no se especifica owner, obtener TODOS los inventarios
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject("Error al obtener inventarios.");
    }
  });
}

export async function getInventario(id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('inventarios', 'readonly');
    const store = transaction.objectStore('inventarios');
    const request = store.get(id);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject("Error al obtener inventario.");
  });
}

export async function saveInventario(inventario) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('inventarios', 'readwrite');
    const store = transaction.objectStore('inventarios');
    store.put(inventario);
    
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject("Error al guardar inventario.");
  });
}

export async function deleteInventario(id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('inventarios', 'readwrite');
    const store = transaction.objectStore('inventarios');
    const request = store.delete(id);
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject("Error al eliminar inventario.");
  });
}

// Funciones CRUD para Productos
export async function getProductosByInventario(inventarioId) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('productos', 'readonly');
    const store = transaction.objectStore('productos');
    const index = store.index('byInventario');
    const request = index.getAll(IDBKeyRange.only(inventarioId));
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject("Error al obtener productos.");
  });
}

export async function saveProducto(producto) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('productos', 'readwrite');
    const store = transaction.objectStore('productos');
    store.put(producto);
    
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject("Error al guardar producto.");
  });
}

// Después (funcionalidad completa)
export async function deleteProducto(productoId) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('productos', 'readwrite');
    const store = transaction.objectStore('productos');
    const request = store.delete(productoId);

    request.onsuccess = () => resolve();
    request.onerror = (event) => reject("Error al eliminar producto: " + event.target.error);
  });
}