// ui.js - Lógica de Interfaz de Usuario y renderizado

import * as Main from './main.js'; // Para acceder a variables globales y setters
import * as DB from './db.js';
import * as Utils from './utils.js'; // Para llamadas a utilidades de exportación
import * as Auth from './auth.js'; // Para eliminar usuario desde el UI

let confirmCallback = null; // Para la confirmación

// Sistema de notificaciones
export function showNotification(message, type = 'info', duration = 3000) {
  const container = document.getElementById('notificationContainer');
  const notification = document.createElement('div');
  notification.className = `notification notification-${type}`;
  
  const icons = {
    success: '✓',
    error: '✗',
    warning: '⚠️',
    info: 'ℹ️'
  };
  
  notification.innerHTML = `
    <span class="notification-icon">${icons[type]}</span>
    <span>${message}</span>
  `;
  
  container.appendChild(notification);
  
  if (duration) {
    setTimeout(() => {
      notification.classList.add('hide');
      setTimeout(() => notification.remove(), 300);
    }, duration);
  }
  
  return notification;
}

// Función para mostrar errores de formulario
export function showError(message) {
  const errorDiv = document.getElementById("errorMessage");
  errorDiv.textContent = message;
  errorDiv.style.display = message ? "block" : "none";
}

// Sistema de confirmación
export function showConfirm(message, callback) {
  confirmCallback = callback;
  document.getElementById('confirmModalContent').textContent = message;
  document.getElementById('confirmModal').style.display = 'block';
}

export function confirmAction() {
  if (confirmCallback) {
    confirmCallback();
    confirmCallback = null;
  }
  document.getElementById('confirmModal').style.display = 'none';
}

export function cancelConfirm() {
  confirmCallback = null;
  document.getElementById('confirmModal').style.display = 'none';
}

// Mostrar/Ocultar paneles
export async function showAdminPanel() {
  document.getElementById("loginContainer").style.display = "none";
  document.getElementById("userPanel").style.display = "none";
  document.getElementById("adminPanel").style.display = "block";
  await renderUsuariosTable();
  await renderAdminInventariosTable();
  showTab('manageUsers'); // Mostrar pestaña de gestión de usuarios por defecto
}

export async function showUserPanel() {
  document.getElementById("loginContainer").style.display = "none";
  document.getElementById("adminPanel").style.display = "none";
  document.getElementById("userPanel").style.display = "block";
  await renderInventariosTable();
  showTab('myInventories'); // Mostrar pestaña de mis inventarios por defecto
}

export function showTab(tabId) {
  const tabs = document.querySelectorAll('.tab-content');
  tabs.forEach(tab => {
    tab.classList.remove('active');
    tab.style.display = 'none';
  });
  
  const activeTab = document.getElementById(tabId);
  if (activeTab) {
    activeTab.classList.add('active');
    activeTab.style.display = 'block';
  }

  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => btn.classList.remove('active'));
  
  // Activa el botón correspondiente a la pestaña
  const activeBtn = document.querySelector(`.tabs button[onclick="UI.showTab('${tabId}')"]`);
  if (activeBtn) {
    activeBtn.classList.add('active');
  }

  // Ocultar vistas de productos al cambiar de pestaña
  document.getElementById('productView').style.display = 'none';
  document.getElementById('adminProductView').style.display = 'none';
}

// Modales
export function abrirModal(modalId) {
  document.getElementById(modalId).style.display = 'block';
}

export function cerrarModal(modalId) {
  document.getElementById(modalId).style.display = 'none';
}

// Renderizado de tablas

// Renderizar tabla de usuarios (Admin)
export async function renderUsuariosTable() {
  const usersTableBody = document.getElementById("usuariosTable").querySelector("tbody");
  usersTableBody.innerHTML = "";
  const users = await DB.getAllUsuarios();

  users.forEach(user => {
    const isCurrentUser = Main.currentUser && Main.currentUser.username === user.username;
    const deleteBtn = isCurrentUser ? '' : `<button class="btn btn-danger" onclick="Auth.eliminarUsuario('${user.username}')">Eliminar</button>`;
    const resetPassBtn = isCurrentUser ? '' : `<button class="btn btn-info" onclick="UI.openPasswordManagementModal('${user.username}')">Restablecer Contraseña</button>`;

    // Mostrar el rol Solo Visual)
    const roleBadge = user.role === 'admin' 
      ? '<span class="badge bg-danger">👑 CEO</span>' 
      : '<span class="badge bg-primary">👨‍💼 Usuario</span>';

    usersTableBody.innerHTML += `
      <tr>
        <td>${user.username}</td>
        <td>${roleBadge}</td> <!-- Rol como badge estático -->
        <td>
          <div class="action-buttons">
            ${resetPassBtn}
            ${deleteBtn}
          </div>
        </td>
      </tr>
    `;
  });
}

// Abrir modal de gestión de contraseña para un usuario específico
export function openPasswordManagementModal(username) {
  Main.setUserToManagePassword(username);
  document.getElementById("selectedUserForPass").value = username;
  document.getElementById("newPasswordForUser").value = "";
  Utils.checkPasswordStrength('newPasswordForUser', 'passwordStrengthBarForManagement', 'reqLengthForManagement', 'reqUpperForManagement', 'reqNumberForManagement', 'reqSpecialForManagement');
  abrirModal('passwordManagementModal');
}

// Renderizar tabla de inventarios (Usuario Estándar)
export async function renderInventariosTable() {
  const inventariosTableBody = document.getElementById("inventariosTable").querySelector("tbody");
  inventariosTableBody.innerHTML = "";
  
  // Obtener y actualizar inventarios del usuario actual
  const userInventarios = await DB.getAllInventarios(Main.currentUser.username);
  Main.setInventarios(userInventarios); // Actualizar la variable global
  
  // Obtener término de búsqueda
  const searchTerm = document.getElementById("searchInventoryUser").value.toLowerCase();
  
  // Filtrar inventarios basado en el término de búsqueda
  const filteredInventarios = userInventarios.filter(inv => 
    inv.name.toLowerCase().includes(searchTerm)
  );
  
  // Ordenar inventarios por fecha de creación descendente
  filteredInventarios.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  
  // Renderizar resultados
  if (filteredInventarios.length === 0) {
    inventariosTableBody.innerHTML = `
      <tr>
        <td colspan="3">Aun No Existen Inventarios Xd"${searchTerm}"</td>
      </tr>
    `;
    return;
  }
  
  for (const inventario of filteredInventarios) {
    const productos = await DB.getProductosByInventario(inventario.id);
    const hasProducts = productos.length > 0;
    
    inventariosTableBody.innerHTML += `
      <tr>
        <td>
          ${inventario.name}
          <button class="edit-name-btn" onclick="UI.editInventario('${inventario.id}', '${inventario.name}')">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#2a5298" stroke-width="2">
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
            </svg>
          </button>
        </td>
        <td>
          <div class="action-buttons">
            <button class="btn ${hasProducts ? 'btn-info' : 'btn-success'}" 
                    onclick="UI.viewInventario('${inventario.id}', '${inventario.name}')">
              ${hasProducts ? 'Ver Productos' : 'Agregar Productos'}
            </button>
            <button class="btn btn-danger" onclick="UI.deleteInventario('${inventario.id}')">Eliminar</button>
          </div>
        </td>
        <td>${new Date(inventario.createdAt).toLocaleDateString()}</td>
      </tr>
    `;
  }
}

// Save Inventario - FUNCIÓN MODIFICADA
export async function saveInventario() {
  const inventoryNameInput = document.getElementById("inventoryName");
  const name = inventoryNameInput.value.trim();

  if (!name) {
    showNotification("Ingrese un nombre para el inventario.", "error");
    return;
  }

  if (Main.inventarios.some(inv => inv.name === name && inv.id !== Main.editingId)) {
    showNotification("Ya existe un inventario con ese nombre.", "error");
    return;
  }

  const now = new Date().toISOString();
  const newInventario = {
    id: Main.editingId || `inv-${Date.now()}`,
    name: name,
    owner: Main.currentUser.username,
    createdAt: Main.editingId ? undefined : now,
    lastModified: now
  };

  try {
    await DB.saveInventario(newInventario);
    showNotification("Inventario guardado con éxito!", "success");
    inventoryNameInput.value = "";
    Main.setEditingId(null);
    await renderInventariosTable();
    
    // Solo redirigir si es un nuevo inventario
    if (!Main.editingId) {
      await viewInventario(newInventario.id, newInventario.name);
    }
  } catch (error) {
    showNotification("Error al guardar inventario: " + error.message, "error");
  }
}

// Renderizar tabla de inventarios (Admin)
export async function renderAdminInventariosTable() {
  const adminInventariosTableBody = document.getElementById("adminInventariosTable").querySelector("tbody");
  adminInventariosTableBody.innerHTML = "";
  const allInventarios = await DB.getAllInventarios();
  const searchTerm = document.getElementById("searchInventoryAdmin").value.toLowerCase();
  const filteredInventarios = allInventarios.filter(inv =>
    inv.name.toLowerCase().includes(searchTerm) || 
    inv.owner.toLowerCase().includes(searchTerm)
  );

  if (filteredInventarios.length === 0) {
    adminInventariosTableBody.innerHTML = `
      <tr>
        <td colspan="3">No se encontraron inventarios</td>
      </tr>
    `;
    return;
  }

  filteredInventarios.forEach(inventario => {
    adminInventariosTableBody.innerHTML += `
      <tr>
        <td>${inventario.name}</td>
        <td>${inventario.owner}</td>
        <td>
          <div class="action-buttons">
            <button class="btn btn-info" onclick="UI.viewAdminInventario('${inventario.id}', '${inventario.name}', '${inventario.owner}')">
              Ver Productos
            </button>
            <button class="btn btn-danger" onclick="UI.deleteInventario('${inventario.id}')">
              Eliminar
            </button>
          </div>
        </td>
      </tr>
    `;
  });
}

// Renderizar tabla de productos (Usuario Estándar)
export async function renderProductosTable() {
  const tempContainer = document.createElement('tbody');
  tempContainer.innerHTML = "";

  if (!Main.currentInventario) {
    tempContainer.innerHTML = '<tr><td colspan="8">Seleccione un inventario para ver sus productos.</td></tr>';
  } else {
    Main.setProductos(await DB.getProductosByInventario(Main.currentInventario.id));
    const searchTerm = document.getElementById("searchProduct").value.toLowerCase();
    const filteredProducts = Main.productos.filter(prod =>
      prod.nombre.toLowerCase().includes(searchTerm)
    );

    let totalValorCompra = 0;
    let totalValorVenta = 0;
    let totalGanancia = 0;

    filteredProducts.forEach(producto => {
      const valorCompra = producto.precioCompra * producto.stock;
      const valorVenta = producto.precioVenta * producto.stock;
      const ganancia = valorVenta - valorCompra;

      totalValorCompra += valorCompra;
      totalValorVenta += valorVenta;
      totalGanancia += ganancia;

      tempContainer.innerHTML += `
        <tr data-id="${producto.id}">
          <td><span style="font-weight: bold;">${producto.nombre}</span></td>
          <td class="editable" data-field="precioCompra">
            <span class="view-mode">Q${producto.precioCompra.toFixed(2)}</span>
            <input type="number" class="edit-mode" value="${producto.precioCompra}" step="0.01" style="display:none;">
          </td>
          <td class="editable" data-field="precioVenta">
            <span class="view-mode">Q${producto.precioVenta.toFixed(2)}</span>
            <input type="number" class="edit-mode" value="${producto.precioVenta}" step="0.01" style="display:none;">
          </td>
          <td class="editable" data-field="stock">
            <span class="view-mode">${producto.stock}</span>
            <input type="number" class="edit-mode" value="${producto.stock}" style="display:none;">
          </td>
          <td>Q${valorCompra.toFixed(2)}</td>
          <td>Q${valorVenta.toFixed(2)}</td>
          <td>Q${ganancia.toFixed(2)}</td>
          <td>
            <div class="action-buttons">
              <button class="btn btn-danger" onclick="UI.deleteProducto('${producto.id}')" title="Eliminar">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 6h18"></path>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    });

    document.getElementById("totalValorCompra").textContent = `Q${totalValorCompra.toFixed(2)}`;
    document.getElementById("totalValorVenta").textContent = `Q${totalValorVenta.toFixed(2)}`;
    document.getElementById("totalGanancia").textContent = `Q${totalGanancia.toFixed(2)}`;
  }

  const visibleContainer = document.getElementById("productosTable").querySelector("tbody");
  visibleContainer.innerHTML = tempContainer.innerHTML;
  setupInlineEditing();
}

// Función para actualizar totales
function updateTotals() {
  let totalValorCompra = 0;
  let totalValorVenta = 0;
  let totalGanancia = 0;
  
  Main.productos.forEach(producto => {
    const valorCompra = producto.precioCompra * producto.stock;
    const valorVenta = producto.precioVenta * producto.stock;
    const ganancia = valorVenta - valorCompra;
    
    totalValorCompra += valorCompra;
    totalValorVenta += valorVenta;
    totalGanancia += ganancia;
  });
  
  document.getElementById("totalValorCompra").textContent = `Q${totalValorCompra.toFixed(2)}`;
  document.getElementById("totalValorVenta").textContent = `Q${totalValorVenta.toFixed(2)}`;
  document.getElementById("totalGanancia").textContent = `Q${totalGanancia.toFixed(2)}`;
}

// Modificar la función editInventario
export function editInventario(id, name) {
  // Crear modal de edición con ID fijo
  const modalContent = `
    <div class="modal-content">
      <div class="modal-header">
        <h2>Editar Inventario</h2>
        <span class="close-btn" onclick="UI.cerrarModal('editInventoryModal')">&times;</span>
      </div>
      <div class="modal-body">
        <input type="text" id="editInventoryName" value="${name.replace(/"/g, '&quot;')}" class="form-control">
      </div>
      <div class="modal-footer">
        <button onclick="UI.updateInventoryName('${id}')" class="btn btn-primary">Guardar</button>
      </div>
    </div>
  `;
  
  const modal = document.getElementById('editInventoryModal');
  modal.innerHTML = modalContent;
  modal.style.display = 'block';
}

export async function updateInventoryName(id) {
  const newName = document.getElementById('editInventoryName').value.trim();
  
  if (!newName) {
    showNotification('El nombre no puede estar vacío', 'error');
    return;
  }

  try {
    const inventario = await DB.getInventario(id);
    if (!inventario) throw new Error('Inventario no encontrado');
    
    // Verificar si el nombre ya existe
    const userInventarios = await DB.getAllInventarios(Main.currentUser.username);
    const nameExists = userInventarios.some(inv => 
      inv.name === newName && inv.id !== id
    );
    
    if (nameExists) {
      showNotification("Ya existe un inventario con ese nombre", "error");
      return;
    }

    inventario.name = newName;
    inventario.lastModified = new Date().toISOString();
    
    await DB.saveInventario(inventario);
    showNotification('Nombre actualizado', 'success');
    cerrarModal('editInventoryModal');
    await renderInventariosTable();
  } catch (error) {
    showNotification(error.message, 'error');
  }
}

export async function viewInventario(inventarioId, inventarioName) {
  try {
    const inventario = await DB.getInventario(inventarioId);
    if (!inventario) {
      showNotification("Inventario no encontrado.", "error");
      return;
    }

    Main.setCurrentInventario(inventario);
    document.getElementById("productViewTitle").textContent = `Productos de ${inventarioName}`;
    
    // Mostrar la vista correcta
    showTab('productView');
    document.getElementById("productView").style.display = "block";
    
    // Resetear formulario
    document.getElementById("productName").value = "";
    document.getElementById("productPriceCompra").value = "";
    document.getElementById("productPriceVenta").value = "";
    document.getElementById("productStock").value = "";
    Main.setEditingId(null);
    
    await renderProductosTable();
  } catch (error) {
    showNotification("Error al cargar inventario: " + error.message, "error");
  }
}

export function hideProductView() {
  // Limpiar el campo de búsqueda antes de ocultar la vista
  document.getElementById("searchInventoryUser").value = "";
  document.getElementById("productView").style.display = "none";
  Main.setCurrentInventario(null);
  
  // Volver a renderizar la tabla para mostrar todos los inventarios
  renderInventariosTable();
}

// CRUD Productos (User Panel)
export async function saveProducto() {
  const productNameInput = document.getElementById("productName");
  const productPriceCompraInput = document.getElementById("productPriceCompra");
  const productPriceVentaInput = document.getElementById("productPriceVenta");
  const productStockInput = document.getElementById("productStock");

  const nombre = productNameInput.value.trim();
  const precioCompra = parseFloat(productPriceCompraInput.value);
  const precioVenta = parseFloat(productPriceVentaInput.value);
  const stock = parseInt(productStockInput.value);

  // Validaciones
  if (!nombre || isNaN(precioCompra) || isNaN(precioVenta) || isNaN(stock)) {
    showNotification("Por favor, complete todos los campos y use números válidos.", "error");
    return;
  }

  if (precioCompra <= 0 || precioVenta <= 0 || stock < 0) {
    showNotification("Precios y stock deben ser valores positivos.", "error");
    return;
  }

  if (!Main.currentInventario) {
    showNotification("Debe seleccionar un inventario primero.", "error");
    return;
  }

  try {
    const existingProducts = await DB.getProductosByInventario(Main.currentInventario.id);
    if (existingProducts.some(p => p.nombre === nombre && p.id !== Main.editingId)) {
      showNotification("Ya existe un producto con ese nombre en este inventario.", "error");
      return;
    }

    const newProducto = {
      id: Main.editingId || `prod-${Date.now()}`,
      inventarioId: Main.currentInventario.id,
      nombre,
      precioCompra,
      precioVenta,
      stock
    };

    await DB.saveProducto(newProducto);
    
    // Limpiar formulario
    productNameInput.value = "";
    productPriceCompraInput.value = "";
    productPriceVentaInput.value = "";
    productStockInput.value = "";
    
    // Se devuelve el foco al campo del nombre del producto.
    productNameInput.focus();

    // Actualizar lista de productos
    Main.setProductos(await DB.getProductosByInventario(Main.currentInventario.id));
    
    // Forzar rerender
    await renderProductosTable();
    
    showNotification("Producto guardado con éxito!", "success");
    Main.setEditingId(null);
    
  } catch (error) {
    console.error("Error saving product:", error);
    showNotification("Error al guardar producto: " + error.message, "error");
  }
}

export function editProducto(id) {
  const producto = Main.productos.find(p => p.id === id);
  if (!producto) {
    showNotification("Producto no encontrado", "error");
    return;
  }

  // Crear el contenido del modal
  const modalContent = `
    <div class="modal-content">
      <div class="modal-header">
        <h2>Editar Producto</h2>
        <span class="close-btn" onclick="UI.cerrarModal('editProductModal')">&times;</span>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label for="editProductName">Nombre del Producto</label>
          <input type="text" id="editProductName" value="${producto.nombre.replace(/"/g, '&quot;')}" class="form-control">
        </div>
        <div class="form-group">
          <label for="editProductPriceCompra">Precio Compra</label>
          <input type="number" id="editProductPriceCompra" value="${producto.precioCompra}" step="0.01" class="form-control">
        </div>
        <div class="form-group">
          <label for="editProductPriceVenta">Precio Venta</label>
          <input type="number" id="editProductPriceVenta" value="${producto.precioVenta}" step="0.01" class="form-control">
        </div>
        <div class="form-group">
          <label for="editProductStock">Cantidad</label>
          <input type="number" id="editProductStock" value="${producto.stock}" class="form-control">
        </div>
      </div>
      <div class="modal-footer">
        <button onclick="UI.updateProducto('${id}')" class="btn btn-primary">Guardar Cambios</button>
      </div>
    </div>
  `;
  
  // Mostrar el modal
  const modal = document.getElementById('editProductModal');
  modal.innerHTML = modalContent;
  modal.style.display = 'block';
}

// Función para actualizar el producto
export async function updateProducto(id) {
  const nombre = document.getElementById('editProductName').value.trim();
  const precioCompra = parseFloat(document.getElementById('editProductPriceCompra').value);
  const precioVenta = parseFloat(document.getElementById('editProductPriceVenta').value);
  const stock = parseInt(document.getElementById('editProductStock').value);

  // Validaciones
  if (!nombre || isNaN(precioCompra) || isNaN(precioVenta) || isNaN(stock)) {
    showNotification("Complete todos los campos correctamente", "error");
    return;
  }

  try {
    const producto = Main.productos.find(p => p.id === id);
    if (!producto) throw new Error('Producto no encontrado');

    // Verificar si el nombre ya existe (excepto para este producto)
    const productosEnInventario = await DB.getProductosByInventario(Main.currentInventario.id);
    const nombreExiste = productosEnInventario.some(p => 
      p.nombre === nombre && p.id !== id
    );

    if (nombreExiste) {
      showNotification("Ya existe un producto con ese nombre en este inventario", "error");
      return;
    }

    // Actualizar el producto
    producto.nombre = nombre;
    producto.precioCompra = precioCompra;
    producto.precioVenta = precioVenta;
    producto.stock = stock;

    await DB.saveProducto(producto);
    showNotification("Producto actualizado con éxito", "success");
    cerrarModal('editProductModal');
    await renderProductosTable();
  } catch (error) {
    showNotification("Error al actualizar producto: " + error.message, "error");
  }
}

export async function deleteProducto(id) {
  showConfirm("¿Está seguro de eliminar este producto? Esta acción no se puede deshacer.", async () => {
    try {
      await DB.deleteProducto(id);
      // Actualizar la lista de productos
      Main.setProductos(Main.productos.filter(p => p.id !== id));
      await renderProductosTable();
      showNotification("Producto eliminado con éxito.", "success");
    } catch (error) {
      console.error("Error deleting product:", error);
      showNotification(`Error al eliminar producto: ${error.message}`, "error");
    }
  });
}

// Configura la edición en línea para las celdas editables de la tabla de productos
export function setupInlineEditing() {
  const editableCells = document.querySelectorAll('.editable');
  editableCells.forEach(cell => {
    const viewMode = cell.querySelector('.view-mode');
    const editMode = cell.querySelector('.edit-mode');

    viewMode.addEventListener('click', () => {
      viewMode.style.display = 'none';
      editMode.style.display = 'inline-block';
      editMode.focus();
    });

    editMode.addEventListener('blur', async () => {
      viewMode.style.display = 'inline-block';
      editMode.style.display = 'none';

      const newValue = parseFloat(editMode.value);
      const field = cell.getAttribute('data-field');
      const row = cell.closest('tr');
      const productId = row.getAttribute('data-id');

      // Busca el producto en Main.productos
      const producto = Main.productos.find(p => p.id === productId);

      if (producto && !isNaN(newValue) && newValue >= 0) {
        producto[field] = field.includes('precio') ? newValue : Math.floor(newValue);

        // Actualiza la vista
        viewMode.textContent = field.includes('precio')
          ? `Q${newValue.toFixed(2)}`
          : newValue;

        // Recalcula los valores de la fila
        const valorCompra = producto.precioCompra * producto.stock;
        const valorVenta = producto.precioVenta * producto.stock;
        const ganancia = valorVenta - valorCompra;

        // Actualiza las celdas de valores
        row.cells[4].textContent = `Q${valorCompra.toFixed(2)}`;
        row.cells[5].textContent = `Q${valorVenta.toFixed(2)}`;
        row.cells[6].textContent = `Q${ganancia.toFixed(2)}`;

        // Actualiza totales globales
        updateTotals();

        // Guarda en IndexedDB
        try {
          await DB.saveProducto(producto);
        } catch (error) {
          showNotification('Error al guardar cambios: ' + error.message, 'error');
          renderProductosTable(); // Revertir cambios si falla
        }
      } else {
        // Valor inválido, revertir
        renderProductosTable();
      }
    });
  });
}

// Admin Product View - FUNCIÓN CORREGIDA
export async function viewAdminInventario(inventarioId, inventarioName, ownerName) {
  try {
    const inventario = await DB.getInventario(inventarioId);
    if (!inventario) {
      showNotification("Inventario no encontrado.", "error");
      return;
    }

    // Actualizar el inventario actual en el estado global
    Main.setCurrentInventario(inventario);
    
    // Ocultar todas las pestañas primero
    document.querySelectorAll('.tab-content').forEach(tab => {
      tab.classList.remove('active');
      tab.style.display = 'none';
    });
    
    // Mostrar específicamente la vista de productos de admin
    document.getElementById("adminProductView").style.display = "block";
    document.getElementById("adminProductView").classList.add("active");
    
    // Ocultar otras vistas
    document.getElementById("manageInventoriesAdmin").style.display = "none";
    document.getElementById("manageUsers").style.display = "none";
    
    // Actualizar el título
    document.getElementById("adminProductViewTitle").textContent = 
      `Productos de "${inventarioName}" (Propietario: ${ownerName})`;
    
    // Renderizar los productos
    await renderAdminProductsViewTable(inventarioId);
    
  } catch (error) {
    console.error("Error al ver inventario admin:", error);
    showNotification("Error al cargar los productos del inventario", "error");
  }
}

// Función para volver desde la vista de productos de admin
export function hideAdminProductView() {
  document.getElementById("adminProductView").style.display = "none";
  document.getElementById("adminProductView").classList.remove("active");
  
  // Mostrar la pestaña de gestión de inventarios
  document.getElementById("manageInventoriesAdmin").style.display = "block";
  document.getElementById("manageInventoriesAdmin").classList.add("active");
  
  // Actualizar botones de pestaña activa
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  const inventoryBtn = document.querySelector('.tabs button[onclick="UI.showTab(\'manageInventoriesAdmin\')"]');
  if (inventoryBtn) {
    inventoryBtn.classList.add('active');
  }
}

// Renderizado de productos para Admin Product View - MEJORADA
export async function renderAdminProductsViewTable(inventarioId) {
  const adminProductsListDiv = document.getElementById("adminProductsList");
  
  try {
    // Obtener productos del inventario específico
    const productos = await DB.getProductosByInventario(inventarioId);
    
    if (productos.length === 0) {
      adminProductsListDiv.innerHTML = `
        <div style="text-align: center; padding: 40px; color: #666;">
          <p style="font-size: 18px;">Este inventario no tiene productos agregados</p>
        </div>
      `;
      return;
    }
    
    let html = `
      <div class="product-actions">
        <button class="btn btn-export" onclick="Utils.exportAdminToExcel('${inventarioId}')">
          <span>📊 Exportar a Excel</span>
        </button>
        <button class="btn btn-export" onclick="Utils.exportAdminToPDF('${inventarioId}')">
          <span>📄 Exportar a PDF</span>
        </button>
      </div>
      
      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th>Precio Compra</th>
              <th>Precio Venta</th>
              <th>Cantidad</th>
              <th>Valor Compra</th>
              <th>Valor Venta</th>
              <th>Ganancia</th>
            </tr>
          </thead>
          <tbody>
    `;
    
    // Calcular totales
    let totalValorCompra = 0;
    let totalValorVenta = 0;
    let totalGanancia = 0;

    productos.forEach(prod => {
      const valorCompra = prod.precioCompra * prod.stock;
      const valorVenta = prod.precioVenta * prod.stock;
      const ganancia = valorVenta - valorCompra;

      totalValorCompra += valorCompra;
      totalValorVenta += valorVenta;
      totalGanancia += ganancia;
      
      html += `
        <tr>
          <td><span class="product-name-bold">${prod.nombre}</span></td>
          <td>Q${prod.precioCompra.toFixed(2)}</td>
          <td>Q${prod.precioVenta.toFixed(2)}</td>
          <td>${prod.stock}</td>
          <td>Q${valorCompra.toFixed(2)}</td>
          <td>Q${valorVenta.toFixed(2)}</td>
          <td>Q${ganancia.toFixed(2)}</td>
        </tr>
      `;
    });
    
    html += `
          </tbody>
          <tfoot>
            <tr style="font-weight:bold; background:#f8f9fa;">
              <td colspan="3">TOTALES</td>
              <td></td>
              <td>Q${totalValorCompra.toFixed(2)}</td>
              <td>Q${totalValorVenta.toFixed(2)}</td>
              <td>Q${totalGanancia.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
    
    adminProductsListDiv.innerHTML = html;
  } catch (error) {
    console.error("Error renderizando productos admin:", error);
    adminProductsListDiv.innerHTML = `
      <div class="error-message">
        Error al cargar los productos. Intente nuevamente.
      </div>
    `;
  }
}

// Función para eliminar inventario (común para admin y usuario)
export async function deleteInventario(id) {
  showConfirm("¿Está seguro de eliminar este inventario? Esta acción eliminará todos los productos asociados y no se puede deshacer.", async () => {
    try {
      // Primero eliminar todos los productos del inventario
      const productos = await DB.getProductosByInventario(id);
      for (const producto of productos) {
        await DB.deleteProducto(producto.id);
      }
      
      // Luego eliminar el inventario
      await DB.deleteInventario(id);
      
      // Actualizar la interfaz según el panel actual
      if (Main.currentUser.role === 'admin') {
        await renderAdminInventariosTable();
      } else {
        await renderInventariosTable();
      }
      
      showNotification("Inventario eliminado con éxito.", "success");
    } catch (error) {
      console.error("Error deleting inventory:", error);
      showNotification(`Error al eliminar inventario: ${error.message}`, "error");
    }
  });
}