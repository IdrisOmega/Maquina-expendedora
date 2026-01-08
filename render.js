// UI simple: estado local del dinero insertado, compras por IPC

const dineroInsertado = {
  "5": 0, "10": 0, "20": 0, "50": 0,
  "100": 0, "200": 0,
  "500": 0, "1000": 0, "2000": 0
};

function centimosAeuros(centimos) {
  return (centimos / 100).toFixed(2);
}

function totalInsertado() {
  let total = 0;
  for (const k of Object.keys(dineroInsertado)) total += parseInt(k) * dineroInsertado[k];
  return total;
}

function actualizarDineroPantalla() {
  document.getElementById("dineroTotal").innerText = centimosAeuros(totalInsertado());
}

function escribir(mensaje) {
  document.getElementById("pantalla").innerText = mensaje;
}

let productos = [];

async function cargarProductos() {
  productos = await window.api.obtenerProductos();
  const select = document.getElementById("selectProducto");
  select.innerHTML = "";

  for (const p of productos) {
    const op = document.createElement("option");
    op.value = p.posicion;
    op.textContent = `${p.posicion} - ${p.nombre}`;
    select.appendChild(op);
  }

  select.addEventListener("change", mostrarProducto);
  mostrarProducto();
}

function buscarProducto(codigo) {
  return productos.find(p => p.posicion === codigo);
}

function mostrarProducto() {
  const codigo = document.getElementById("selectProducto").value;
  const p = buscarProducto(codigo);

  console.log("Producto seleccionado:", p);

  if (!p) return;

  console.log("URL imagen:", p.imagenUrl);

  document.getElementById("imgProducto").src = p.imagenUrl;
  document.getElementById("infoProducto").innerText =
    `Nombre: ${p.nombre} | Precio: ${(p.precioCentimos / 100).toFixed(2)} € | Stock: ${p.stock}`;
}


function resetDinero() {
  for (const k of Object.keys(dineroInsertado)) dineroInsertado[k] = 0;
  actualizarDineroPantalla();
}

document.addEventListener("DOMContentLoaded", async () => {
  await cargarProductos();
  actualizarDineroPantalla();

  // botones meter dinero
  for (const b of document.querySelectorAll(".moneda")) {
    b.addEventListener("click", () => {
      const denom = b.dataset.denom;
      dineroInsertado[denom]++;
      actualizarDineroPantalla();
      escribir(`Has metido ${centimosAeuros(parseInt(denom))} €`);
    });
  }

  document.getElementById("btnVerPrecio").addEventListener("click", async () => {
    const codigo = document.getElementById("selectProducto").value;

    // llamo a comprar con 0 para que te conteste con el precio (como pide el ejercicio)
    const todoCero = {};
    for (const k of Object.keys(dineroInsertado)) todoCero[k] = 0;

    const res = await window.api.comprar({ codigo, dineroInsertado: todoCero });
    escribir(res.mensaje);
  });

  document.getElementById("btnComprar").addEventListener("click", async () => {
    const codigo = document.getElementById("selectProducto").value;

    const res = await window.api.comprar({ codigo, dineroInsertado });
    escribir(res.mensaje);

    if (res.ok) {
      resetDinero();
      await cargarProductos(); // refrescar stock
    }
  });

  document.getElementById("btnCancelar").addEventListener("click", () => {
    const devolucion = centimosAeuros(totalInsertado());
    resetDinero();
    escribir(`Cancelado. Se te devuelve ${devolucion} €`);
  });

  // Admin
  document.getElementById("btnEntrarAdmin").addEventListener("click", () => {
    const clave = document.getElementById("claveAdmin").value;
    if (clave === "1234") {
      document.getElementById("panelAdmin").style.display = "block";
      escribir("Admin abierto.");
    } else {
      escribir("Clave incorrecta.");
    }
  });

  document.getElementById("btnReponer").addEventListener("click", async () => {
    const codigo = document.getElementById("repCodigo").value.trim();
    const cantidad = parseInt(document.getElementById("repCantidad").value);
    const res = await window.api.adminReponer({ codigo, cantidad });
    escribir(res.mensaje);
    await cargarProductos();
  });

  document.getElementById("btnPrecio").addEventListener("click", async () => {
    const codigo = document.getElementById("precioCodigo").value.trim();
    const euros = Number(document.getElementById("precioEuros").value);
    const precioCentimos = Math.round(euros * 100);

    const res = await window.api.adminCambiarPrecio({ codigo, precioCentimos });
    escribir(res.mensaje);
    await cargarProductos();
  });

  document.getElementById("btnMeterCambio").addEventListener("click", async () => {
    const denom = parseInt(document.getElementById("cambioDenom").value);
    const cant = parseInt(document.getElementById("cambioCant").value);

    const res = await window.api.adminMeterCambio({ denominacionCentimos: denom, cantidad: cant });
    escribir(res.mensaje);
  });

  document.getElementById("btnSacarDinero").addEventListener("click", async () => {
    const res = await window.api.adminSacarDinero();
    escribir(res.mensaje + "\n" + JSON.stringify(res.retirado, null, 2));
  });
});
