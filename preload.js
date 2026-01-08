const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  obtenerProductos: () => ipcRenderer.invoke("obtener_productos"),
  obtenerCaja: () => ipcRenderer.invoke("obtener_caja"),
  comprar: (datos) => ipcRenderer.invoke("comprar", datos),

  adminReponer: (datos) => ipcRenderer.invoke("admin_reponer", datos),
  adminCambiarPrecio: (datos) => ipcRenderer.invoke("admin_cambiar_precio", datos),
  adminMeterCambio: (datos) => ipcRenderer.invoke("admin_meter_cambio", datos),
  adminSacarDinero: () => ipcRenderer.invoke("admin_sacar_dinero"),
});
