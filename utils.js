// utils.js - Lógica de Interfaz de Usuario y renderizado

import * as UI from './ui.js';
import * as Main from './main.js'; // Para acceder a currentInventario, currentUser, productos
import * as DB from './db.js';


export function debounce(func, wait, immediate) {
  let timeout;
  return function() {
    const context = this;
    const args = arguments;
    const later = function() {
      timeout = null;
      if (!immediate) func.apply(context, args);
    };
    const callNow = immediate && !timeout;
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
    if (callNow) func.apply(context, args);
  };
}

// Función auxiliar para actualizar la visualización de la fortaleza de la contraseña (sin cambios)
export function checkPasswordStrength(passwordInputId, strengthBarId, reqLengthId, reqUpperId, reqNumberId, reqSpecialId) {
  const password = document.getElementById(passwordInputId).value;
  const strengthBar = document.getElementById(strengthBarId);
  const reqLength = document.getElementById(reqLengthId);
  const reqUpper = document.getElementById(reqUpperId);
  const reqNumber = document.getElementById(reqNumberId);
  const reqSpecial = document.getElementById(reqSpecialId);

  // Validaciones
  const hasMinLength = password.length >= 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

  // Actualizar lista de requisitos
  if (reqLength) reqLength.classList.toggle('valid', hasMinLength);
  if (reqUpper) reqUpper.classList.toggle('valid', hasUpperCase);
  if (reqNumber) reqNumber.classList.toggle('valid', hasNumber);
  if (reqSpecial) reqSpecial.classList.toggle('valid', hasSpecialChar);

  // Calcular fortaleza
  let strength = 0;
  if (hasMinLength) strength += 25;
  if (hasUpperCase) strength += 25;
  if (hasNumber) strength += 25;
  if (hasSpecialChar) strength += 25;

  if (strengthBar) {
    strengthBar.className = 'strength-bar'; // Resetear clases
    if (strength === 25) {
      strengthBar.classList.add('weak');
    } else if (strength === 50) {
      strengthBar.classList.add('medium');
    } else if (strength === 75) {
      strengthBar.classList.add('strong');
    } else if (strength === 100) {
      strengthBar.classList.add('very-strong');
    }
  }

  return strength === 100; // Devuelve true si la contraseña es fuerte
}


// Función para generar La captura de pantalla del PDF
async function generatePrintableTableContainer(isUserPanel, inventarioId = null) {
  const currentUser = Main.currentUser;
  let currentInventario = Main.currentInventario;
  let tableToClone = null;
  // Obtenemos la lista de productos para el resumen
  let productos = [];

  if (isUserPanel) {
    tableToClone = document.getElementById('productosTable');
    productos = Main.productos; // Usamos los productos ya cargados
  } else {
    await UI.renderAdminProductsViewTable(inventarioId);
    tableToClone = document.getElementById("adminProductsList").querySelector('table');
    currentInventario = await DB.getInventario(inventarioId);
    productos = await DB.getProductosByInventario(inventarioId); // Obtenemos productos para el admin
  }

  if (!currentUser || !currentInventario || !tableToClone) {
    UI.showNotification("No hay productos o inventario para exportar.", "warning");
    return null;
  }

  const tempContainer = document.createElement('div');
  
  Object.assign(tempContainer.style, {
      position: 'absolute',
      left: '-9999px',
      top: '0',
      width: '1200px',
      padding: '20px',
      fontFamily: "'Poppins', sans-serif"
  });

  const now = new Date();
  const formattedDateTime = now.toLocaleString('es-GT', {
      dateStyle: 'long',
      timeStyle: 'medium'
  });

const headerHtml = `
<div style="
    text-align: center;
    margin-bottom: 25px;
    background: #ffffff;
    padding: 20px;
    border-radius: 12px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
    border-top: 4px solid #f72585;
    font-family: 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
">
    <h1 style="
        font-size: 2rem;
        margin: 0 0 12px 0;
        color: #3a0ca3;
        text-shadow: none;
        letter-spacing: 0.3px;
        position: relative;
        display: inline-block;
    ">
        📋 INVENTARIO: ${currentInventario.name.toUpperCase()}
        <span style="
            content: '';
            position: absolute;
            bottom: -5px;
            left: 25%;
            width: 50%;
            height: 3px;
            background: linear-gradient(90deg, #f72585 0%, #7209b7 100%);
            border-radius: 3px;
        "></span>
    </h1>
    
    <div style="
        display: flex;
        justify-content: center;
        flex-wrap: wrap;
        gap: 15px;
        margin-top: 18px;
    ">
        <div style="
            background: #f8f9fa;
            padding: 6px 12px;
            border-radius: 18px;
            border: 1px solid #e9ecef;
            display: flex;
            align-items: center;
        ">
            <span style="
                background: #4895ef;
                color: white;
                width: 24px;
                height: 24px;
                border-radius: 50%;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                margin-right: 6px;
                font-size: 12px;
            ">
                👤
            </span>
            <span style="color: #495057; font-weight: 500; font-size: 14px;">
                ${currentUser.username}
            </span>
        </div>
        
        <div style="
            background: #f8f9fa;
            padding: 6px 12px;
            border-radius: 18px;
            border: 1px solid #e9ecef;
            display: flex;
            align-items: center;
        ">
            <span style="
                background: #4cc9f0;
                color: white;
                width: 24px;
                height: 24px;
                border-radius: 50%;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                margin-right: 6px;
                font-size: 12px;
            ">
                📅
            </span>
            <span style="color: #495057; font-weight: 500; font-size: 14px;">
                ${formattedDateTime}
            </span>
        </div>
    </div>
</div>
`;
  
  // === PASO 2: CREACIÓN DEL CUADRO DE RESUMEN ===
  const totalProductos = productos.length;
const totalUnidades = productos.reduce((sum, p) => sum + (p.stock || 0), 0);
const inversionTotal = productos.reduce((sum, p) => sum + ((p.precioCompra || 0) * (p.stock || 0)), 0);
const gananciaPotencial = productos.reduce((sum, p) => sum + (((p.precioVenta || 0) - (p.precioCompra || 0)) * (p.stock || 0)), 0);

const summaryHtml = `
  <div style="
    display: flex;
    justify-content: space-between;
    gap: 24px;
    margin: 32px 0 28px 0;
    flex-wrap: wrap;
    font-family: 'Segoe UI', Roboto, sans-serif;
  ">
    <div style="
      flex: 1 1 0;
      min-width: 180px;
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 2px 12px rgba(44,62,80,0.07);
      padding: 22px 18px 18px 18px;
      display: flex;
      flex-direction: column;
      align-items: center;
      border-top: 4px solid #3a0ca3;
    ">
      <div style="font-size: 2.1rem; color: #3a0ca3; margin-bottom: 8px;">📦</div>
      <div style="font-size: 1.05rem; color: #555; font-weight: 500;">Productos</div>
      <div style="font-size: 2.1rem; font-weight: bold; color: #222;">${totalProductos}</div>
    </div>
    <div style="
      flex: 1 1 0;
      min-width: 180px;
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 2px 12px rgba(44,62,80,0.07);
      padding: 22px 18px 18px 18px;
      display: flex;
      flex-direction: column;
      align-items: center;
      border-top: 4px solid #4895ef;
    ">
      <div style="font-size: 2.1rem; color: #4895ef; margin-bottom: 8px;">🔢</div>
      <div style="font-size: 1.05rem; color: #555; font-weight: 500;">Unidades</div>
      <div style="font-size: 2.1rem; font-weight: bold; color: #222;">${totalUnidades}</div>
    </div>
    <div style="
      flex: 1 1 0;
      min-width: 180px;
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 2px 12px rgba(44,62,80,0.07);
      padding: 22px 18px 18px 18px;
      display: flex;
      flex-direction: column;
      align-items: center;
      border-top: 4px solid #43aa8b;
    ">
      <div style="font-size: 2.1rem; color: #43aa8b; margin-bottom: 8px;">💸</div>
      <div style="font-size: 1.05rem; color: #555; font-weight: 500;">Inversión Total</div>
      <div style="font-size: 2.1rem; font-weight: bold; color: #222;">Q${inversionTotal.toLocaleString('es-GT', {minimumFractionDigits:2})}</div>
    </div>
    <div style="
      flex: 1 1 0;
      min-width: 180px;
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 2px 12px rgba(44,62,80,0.07);
      padding: 22px 18px 18px 18px;
      display: flex;
      flex-direction: column;
      align-items: center;
      border-top: 4px solid #f72585;
    ">
      <div style="font-size: 2.1rem; color: #f72585; margin-bottom: 8px;">📈</div>
      <div style="font-size: 1.05rem; color: #555; font-weight: 500;">Ganancia Total</div>
      <div style="font-size: 2.1rem; font-weight: bold; color: #222;">Q${gananciaPotencial.toLocaleString('es-GT', {minimumFractionDigits:2})}</div>
    </div>
  </div>
`;
  
  // Se agregan el encabezado y el resumen al contenedorsd
  tempContainer.innerHTML = headerHtml + summaryHtml;

  const clonedTable = tableToClone.cloneNode(true);
  clonedTable.style.width = '100%';
  clonedTable.style.borderCollapse = 'collapse';
  
  const thead = clonedTable.querySelector('thead');
  if (thead) {
    thead.style.backgroundColor = '#0d6efd';
    const ths = thead.querySelectorAll('th');
    ths.forEach(th => {
      th.style.color = 'white';
    });
  }

  clonedTable.querySelectorAll('.editable .edit-mode').forEach(el => el.style.display = 'none');
  clonedTable.querySelectorAll('.editable .view-mode').forEach(el => el.style.display = 'inline');
  tempContainer.appendChild(clonedTable);
  document.body.appendChild(tempContainer);

  return tempContainer;
}

// === PASO 3: FUNCIÓN createPdf CON NÚMERO DE PÁGINA ===
async function createPdf(container, outputFilename) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'letter');
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 10;

    try {
        // 1️⃣ Capturar encabezado y resumen como imagen
        const headerSummary = document.createElement('div');
        headerSummary.style.width = container.style.width;
        headerSummary.innerHTML = container.children[0].outerHTML + container.children[1].outerHTML;
        document.body.appendChild(headerSummary);

        const headerCanvas = await html2canvas(headerSummary, {
            scale: 1.5,
            useCORS: true,
            backgroundColor: '#ffffff'
        });
        document.body.removeChild(headerSummary);

        const imgWidth = pageWidth - margin * 2;
        const imgHeight = (headerCanvas.height * imgWidth) / headerCanvas.width;
        doc.addImage(headerCanvas.toDataURL('image/jpeg', 0.85), 'JPEG', margin, margin, imgWidth, imgHeight);

        // 2️⃣ Preparar datos de tabla (quitando columna de acciones)
        const table = container.querySelector('table');
        const tableHead = [];
        const tableBody = [];

        table.querySelectorAll('thead tr').forEach(tr => {
            const row = [];
            tr.querySelectorAll('th').forEach((th, i) => {
                if (!th.innerText.toLowerCase().includes("acción")) {
                    row.push(th.innerText.trim());
                }
            });
            tableHead.push(row);
        });

        table.querySelectorAll('tbody tr').forEach(tr => {
            const row = [];
            tr.querySelectorAll('td').forEach((td, i) => {
                if (tableHead[0][i] !== undefined) {
                    row.push(td.innerText.trim());
                }
            });
            tableBody.push(row);
        });

        // 3️⃣ Totales como en el sistema
        const toNum = v => Number(String(v).replace(/[^\d.-]/g, '')) || 0;
        const fmtQ = n => `Q${Number(n).toLocaleString('es-GT', { minimumFractionDigits: 2 })}`;
        const resumenCards = container.children[1]; // el bloque de tarjetas
        const totalUnidades   = toNum(resumenCards.querySelector(":scope div:nth-child(2) div:last-child").innerText);
        const inversionTotal  = toNum(resumenCards.querySelector(":scope div:nth-child(3) div:last-child").innerText);
        const gananciaTotal   = toNum(resumenCards.querySelector(":scope div:nth-child(4) div:last-child").innerText);
        const valorVentaTotal = inversionTotal + gananciaTotal;
        const totalRow = [];

        // "TOTALES" ocupa 4 columnas (Producto, Precio Compra, Precio Venta, Cantidad)
        totalRow.push({ content: "TOTALES", colSpan: 4, styles: { halign: 'center', fontStyle: 'bold' } });
        for (let i = 4; i < tableHead[0].length; i++) {
          const h = tableHead[0][i].toLowerCase();
          if (h.includes("valor compra")) totalRow.push(fmtQ(inversionTotal));
          else if (h.includes("valor venta")) totalRow.push(fmtQ(valorVentaTotal));
          else if (h.includes("ganancia")) totalRow.push(fmtQ(gananciaTotal));
          else if (h.includes("acción")) totalRow.push("");
          else totalRow.push("");
}

tableBody.push(totalRow);

        // 4️⃣ Estilos creativos
        doc.autoTable({
            head: tableHead,
            body: tableBody,
            startY: margin + imgHeight + 5,
            margin: { left: margin, right: margin },
            styles: {
                font: "helvetica",
                fontSize: 9,
                cellPadding: 3,
                halign: 'center',
                valign: 'middle',
                lineColor: [210, 210, 210],
                lineWidth: 0.1
            },
            headStyles: {
                fillColor: [100, 30, 200], // morado vibrante
                textColor: 255,
                fontStyle: 'bold'
            },
            alternateRowStyles: {
                fillColor: [245, 245, 255] // zebra claro
            },
            bodyStyles: {
                textColor: [33, 37, 41]
            },
            didParseCell: (data) => {
                if (data.section === 'body' && data.row.index === tableBody.length - 1) {
                    data.cell.styles.fillColor = [255, 230, 150];
                    data.cell.styles.fontStyle = 'bold';
                }
            },
            theme: 'grid',
            didDrawPage: () => {
                doc.setFontSize(10);
                doc.setTextColor(100);
                doc.text(
                    `Página ${doc.internal.getCurrentPageInfo().pageNumber}`,
                    pageWidth / 2,
                    pageHeight - 5,
                    { align: 'center' }
                );
            }
        });

        // 5️⃣ Guardar PDF
        doc.save(outputFilename);
        UI.showNotification("PDF generado correctamente", "success");

    } catch (err) {
        console.error(err);
        UI.showNotification("Error al exportar PDF", "error");
    }
}

// == Función de exportación a PDF para USUARIOS ==
export async function exportProductsToPDF() {
  const tempContainer = await generatePrintableTableContainer(true);
  if (!tempContainer) return;
  
  const filename = `Inventario_${Main.currentInventario.name}_${new Date().toLocaleDateString('es-GT')}.pdf`;
  await createPdf(tempContainer, filename);
}

// == Función de exportación a PDF para ADMIN ==
export async function exportAdminToPDF(inventarioId) {
  const tempContainer = await generatePrintableTableContainer(false, inventarioId);
  if (!tempContainer) return;

  const inventario = await DB.getInventario(inventarioId);
  const filename = `Inventario_Admin_${inventario.name}_${new Date().toLocaleDateString('es-GT')}.pdf`;
  await createPdf(tempContainer, filename);
}


// =================================================================================
// == FUNCIONES DE EXCEL Y VISIBILIDAD (SIN CAMBIOS) ==
// =================================================================================

// Función de exportación a Excel para usuarios normales
export async function exportProductsToExcel() {
  const productos = Main.productos;
  const currentInventario = Main.currentInventario;
  const currentUser = Main.currentUser;

  if (!currentUser || !currentInventario || productos.length === 0) {
    UI.showNotification("No hay productos para exportar o no hay inventario seleccionado.", "warning");
    return;
  }

  const productsForExport = productos.map(p => ({
      Inventario: currentInventario.name,
      Propietario: currentUser.username,
      Producto: p.nombre,
      'Precio Compra': p.precioCompra,
      'Precio Venta': p.precioVenta,
      Cantidad: p.stock,
      'Valor Compra': (p.precioCompra * p.stock),
      'Valor Venta': (p.precioVenta * p.stock),
      'Ganancia Total': (p.precioVenta * p.stock) - (p.precioCompra * p.stock)
  }));

  const totalValorCompra = productsForExport.reduce((sum, p) => sum + p['Valor Compra'], 0);
  const totalValorVenta = productsForExport.reduce((sum, p) => sum + p['Valor Venta'], 0);
  const totalGanancia = productsForExport.reduce((sum, p) => sum + p['Ganancia Total'], 0);

  productsForExport.push({
    Inventario: 'TOTALES',
    Propietario: '',
    Producto: '',
    'Precio Compra': '',
    'Precio Venta': '',
    Cantidad: '',
    'Valor Compra': totalValorCompra,
    'Valor Venta': totalValorVenta,
    'Ganancia Total': totalGanancia
  });

  const ws = XLSX.utils.json_to_sheet(productsForExport);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Reporte Inventario");
  XLSX.writeFile(wb, `Inventario_${currentInventario.name}_${new Date().toLocaleDateString('es-GT')}.xlsx`);
  UI.showNotification("Reporte Excel generado con éxito.", "success");
}

// Funciones de exportación a Excel para el admin
export async function exportAdminToExcel(inventarioId) {
  const inventario = await DB.getInventario(inventarioId);
  const productos = await DB.getProductosByInventario(inventarioId);

  if (!inventario || productos.length === 0) {
    UI.showNotification("No hay productos para exportar en este inventario o el inventario no existe.", "warning");
    return;
  }

  const productsForExport = productos.map(p => ({
    Inventario: inventario.name,
    Propietario: inventario.owner,
    Producto: p.nombre,
    'Precio Compra': p.precioCompra,
    'Precio Venta': p.precioVenta,
    Cantidad: p.stock,
    'Valor Compra': (p.precioCompra * p.stock),
    'Valor Venta': (p.precioVenta * p.stock),
    'Ganancia Total': (p.precioVenta * p.stock) - (p.precioCompra * p.stock)
  }));

  const totalValorCompra = productsForExport.reduce((sum, p) => sum + p['Valor Compra'], 0);
  const totalValorVenta = productsForExport.reduce((sum, p) => sum + p['Valor Venta'], 0);
  const totalGanancia = totalValorVenta - totalValorCompra;

  productsForExport.push({
    Inventario: 'TOTALES',
    Propietario: '',
    Producto: '',
    'Precio Compra': '',
    'Precio Venta': '',
    Cantidad: '',
    'Valor Compra': totalValorCompra,
    'Valor Venta': totalValorVenta,
    'Ganancia Total': totalGanancia
  });

  const ws = XLSX.utils.json_to_sheet(productsForExport);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Reporte Inventario Admin");
  XLSX.writeFile(wb, `Inventario_Admin_${inventario.name}_${new Date().toLocaleDateString('es-GT')}.xlsx`);
  UI.showNotification("Reporte Excel para admin generado.", "success");
}

// Función para mostrar/ocultar contraseña
export function togglePasswordVisibility(inputId, eyeOpenId, eyeClosedId) {
  const input = document.getElementById(inputId);
  const eyeOpen = document.getElementById(eyeOpenId);
  const eyeClosed = document.getElementById(eyeClosedId);

  if (!input || !eyeOpen || !eyeClosed) {
      console.error(`Error: Elementos no encontrados para el ojito. Input ID: ${inputId}, Ojo abierto ID: ${eyeOpenId}, Ojo cerrado ID: ${eyeClosedId}`);
      UI.showNotification("Error interno: Elementos de visibilidad de contraseña no encontrados.", "error");
      return;
  }

  if (input.type === "password") {
    input.type = "text";
    eyeClosed.classList.add("hidden");
    eyeOpen.classList.remove("hidden");
  } else {
    input.type = "password";
    eyeClosed.classList.remove("hidden");
    eyeOpen.classList.add("hidden");
  }
}