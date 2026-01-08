const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const logica = require("./logica");

let ventana = null;

function crearVentana() {
  ventana = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  ventana.loadFile("index.html");
}

app.whenReady().then(async () => {
  crearVentana();

  // conectamos mongo y creamos datos si no existen
  await logica.conectarMongo();
  await logica.inicializarSiHaceFalta();

  app.on("activate", function () {
    if (BrowserWindow.getAllWindows().length === 0) crearVentana();
  });
});

app.on("window-all-closed", function () {
  if (process.platform !== "darwin") app.quit();
});


ipcMain.handle("obtener_productos", async () => {
  return await logica.obtenerProductos();
});

ipcMain.handle("obtener_caja", async () => {
  return await logica.obtenerCaja();
});

ipcMain.handle("comprar", async (event, datos) => {

  return await logica.comprarProducto(datos.codigo, datos.dineroInsertado);
});

ipcMain.handle("admin_reponer", async (event, datos) => {
  return await logica.reponerProducto(datos.codigo, datos.cantidad);
});

ipcMain.handle("admin_cambiar_precio", async (event, datos) => {
  return await logica.cambiarPrecio(datos.codigo, datos.precioCentimos);
});

ipcMain.handle("admin_meter_cambio", async (event, datos) => {
  return await logica.meterCambio(datos.denominacionCentimos, datos.cantidad);
});

ipcMain.handle("admin_sacar_dinero", async () => {
  return await logica.sacarTodoElDinero();
});
