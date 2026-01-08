  

const { MongoClient } = require("mongodb");
require("dotenv").config();

const MONGODB_URI = process.env.MONGODB_URI || "PON_AQUI_TU_URI_MONGO_ATLAS";
const DB_NOMBRE = process.env.DB_NOMBRE || "maquina_expendedora";

const DENOMINACIONES = [5, 10, 20, 50, 100, 200, 500, 1000, 2000]; // centimos

let cliente = null;
let db = null;

async function conectarMongo() {
  if (db) return;

  cliente = new MongoClient(MONGODB_URI);
  await cliente.connect();
  db = cliente.db(DB_NOMBRE);
}

function eurosAcentimos(euros) {
  return Math.round(Number(euros) * 100);
}

function centimosAeuros(centimos) {
  return (centimos / 100).toFixed(2);
}

function sumarDineroInsertado(dineroInsertado) {
  let total = 0;
  for (const k of Object.keys(dineroInsertado)) {
    total += parseInt(k) * parseInt(dineroInsertado[k]);
  }
  return total;
}

function clonarCaja(caja) {
  const copia = {};
  for (const d of DENOMINACIONES) copia[d] = caja[d] || 0;
  return copia;
}

function calcularCambioGreedy(cambioCentimos, cajaDisponible) {
  const cambio = {};
  for (const d of DENOMINACIONES) cambio[d] = 0;

  let restante = cambioCentimos;

  const desc = [...DENOMINACIONES].sort((a, b) => b - a);
  for (const denom of desc) {
    if (restante <= 0) break;

    const puedoUsar = Math.min(
      cajaDisponible[denom] || 0,
      Math.floor(restante / denom)
    );

    if (puedoUsar > 0) {
      cambio[denom] = puedoUsar;
      restante -= denom * puedoUsar;
    }
  }

  if (restante === 0) {
    return { ok: true, cambio };
  }
  return { ok: false, cambio: null };
}

async function inicializarSiHaceFalta() {
const colProductos = db.collection("Producto");
  const colCaja = db.collection("caja");

  const existeProducto = await colProductos.findOne({});
  if (!existeProducto) {
    await colProductos.insertMany([
      { nombre: "kitkat", precioCentimos: 150, posicion: "1A", stock: 20, imagenUrl: "https://upload.wikimedia.org/wikipedia/commons/3/3b/Japanese_Kit_Kat_Bar.JPG" },
      { nombre: "kinder bueno", precioCentimos: 120, posicion: "2A", stock: 20, imagenUrl: "https://upload.wikimedia.org/wikipedia/commons/a/a1/Kinder_Bueno_-_4_halfed.jpg" },
      { nombre: "milka", precioCentimos: 150, posicion: "3A", stock: 20, imagenUrl: "https://upload.wikimedia.org/wikipedia/commons/8/84/Milka_Alpine_Milk_Chocolate_bar_100g_with_chunks_broken_off.jpg" },

      { nombre: "lays campesinas", precioCentimos: 100, posicion: "1B", stock: 20, imagenUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Potato_Chips%2C_Lays_and_Kurkure.jpg/500px-Potato_Chips%2C_Lays_and_Kurkure.jpg" },
      { nombre: "rufles", precioCentimos: 100, posicion: "2B", stock: 20, imagenUrl: "https://upload.wikimedia.org/wikipedia/commons/d/db/Opened_bag_of_Ruffles_All_Dressed_potato_chips_%28cropped%29.jpg" },
      { nombre: "doritos", precioCentimos: 100, posicion: "3B", stock: 20, imagenUrl: "https://upload.wikimedia.org/wikipedia/commons/4/43/Doritos_bag.jpg" },

      { nombre: "acuarius limón", precioCentimos: 120, posicion: "1C", stock: 20, imagenUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b1/Aquarius_%28Coca-Cola%29.svg/960px-Aquarius_%28Coca-Cola%29.svg.png" },
      { nombre: "cocacola", precioCentimos: 150, posicion: "2C", stock: 20, imagenUrl: "https://upload.wikimedia.org/wikipedia/commons/7/77/Coca-Cola_330ml_can.jpg" },
      { nombre: "fanta naranja", precioCentimos: 150, posicion: "3C", stock: 20, imagenUrl: "https://upload.wikimedia.org/wikipedia/commons/e/ef/Fanta_Orange_Bottle.jpg" },
    ]);
  }

  const existeCaja = await colCaja.findOne({ _id: "caja_principal" });
  if (!existeCaja) {
    const cajaInicial = { _id: "caja_principal" };
    for (const d of DENOMINACIONES) cajaInicial[d] = 10; 
    await colCaja.insertOne(cajaInicial);
  }
}

async function obtenerProductos() {
  const col = db.collection("productos");
  const lista = await col.find({}).sort({ posicion: 1 }).toArray();
  return lista;
}

async function obtenerCaja() {
  const col = db.collection("caja");
  return await col.findOne({ _id: "caja_principal" });
}

async function comprarProducto(codigo, dineroInsertado) {
  const colProductos = db.collection("productos");
  const colCaja = db.collection("caja");

  const producto = await colProductos.findOne({ posicion: codigo });
  if (!producto) {
    return { ok: false, mensaje: "Código incorrecto." };
  }

  if (producto.stock <= 0) {
    return { ok: false, mensaje: "No hay stock de ese producto." };
  }

  const totalInsertado = sumarDineroInsertado(dineroInsertado);

  if (totalInsertado === 0) {
    return {
      ok: false,
      mensaje: `Precio de ${producto.nombre}: ${centimosAeuros(producto.precioCentimos)} €`,
      precio: producto.precioCentimos,
    };
  }

  if (totalInsertado < producto.precioCentimos) {
    const falta = producto.precioCentimos - totalInsertado;
    return {
      ok: false,
      mensaje: `Falta dinero. Te faltan ${centimosAeuros(falta)} €`,
      falta,
    };
  }

  const cambioNecesario = totalInsertado - producto.precioCentimos;

  const caja = await colCaja.findOne({ _id: "caja_principal" });
  const cajaTemp = clonarCaja(caja);

  for (const k of Object.keys(dineroInsertado)) {
    const denom = parseInt(k);
    const cant = parseInt(dineroInsertado[k]);
    if (!DENOMINACIONES.includes(denom)) continue;
    cajaTemp[denom] = (cajaTemp[denom] || 0) + cant;
  }

  let cambioADevolver = {};
  for (const d of DENOMINACIONES) cambioADevolver[d] = 0;

  if (cambioNecesario > 0) {
    const res = calcularCambioGreedy(cambioNecesario, cajaTemp);
    if (!res.ok) {
      return {
        ok: false,
        mensaje: "La máquina no tiene cambio suficiente. Cancela y se te devuelve el dinero.",
        sinCambio: true,
      };
    }
    cambioADevolver = res.cambio;
  }


  const updateCaja = {};
  for (const d of DENOMINACIONES) updateCaja[d] = caja[d] || 0;

  for (const k of Object.keys(dineroInsertado)) {
    const denom = parseInt(k);
    const cant = parseInt(dineroInsertado[k]);
    if (!DENOMINACIONES.includes(denom)) continue;
    updateCaja[denom] += cant;
  }

  for (const d of DENOMINACIONES) {
    updateCaja[d] -= cambioADevolver[d] || 0;
  }

  // guardamos cambios en BD
  await colCaja.updateOne(
    { _id: "caja_principal" },
    { $set: updateCaja }
  );

  // bajamos stock
  await colProductos.updateOne(
    { posicion: codigo },
    { $inc: { stock: -1 } }
  );

  return {
    ok: true,
    mensaje: `Producto entregado: ${producto.nombre}. Cambio: ${centimosAeuros(cambioNecesario)} €`,
    productoEntregado: producto.nombre,
    cambioNecesario,
    cambioADevolver,
  };
}

async function reponerProducto(codigo, cantidad) {
  const col = db.collection("productos");
  const prod = await col.findOne({ posicion: codigo });
  if (!prod) return { ok: false, mensaje: "No existe ese código." };

  await col.updateOne({ posicion: codigo }, { $inc: { stock: cantidad } });
  return { ok: true, mensaje: "Producto repuesto." };
}

async function cambiarPrecio(codigo, precioCentimos) {
  const col = db.collection("productos");
  const prod = await col.findOne({ posicion: codigo });
  if (!prod) return { ok: false, mensaje: "No existe ese código." };

  await col.updateOne({ posicion: codigo }, { $set: { precioCentimos } });
  return { ok: true, mensaje: "Precio actualizado." };
}

async function meterCambio(denominacionCentimos, cantidad) {
  const col = db.collection("caja");
  if (!DENOMINACIONES.includes(denominacionCentimos)) {
    return { ok: false, mensaje: "Denominación no válida." };
  }

  const caja = await col.findOne({ _id: "caja_principal" });
  const nueva = (caja[denominacionCentimos] || 0) + cantidad;

  await col.updateOne(
    { _id: "caja_principal" },
    { $set: { [denominacionCentimos]: nueva } }
  );

  return { ok: true, mensaje: "Cambio metido." };
}

async function sacarTodoElDinero() {
  const col = db.collection("caja");
  const caja = await col.findOne({ _id: "caja_principal" });

  const retirado = {};
  for (const d of DENOMINACIONES) retirado[d] = caja[d] || 0;


  const vacia = {};
  for (const d of DENOMINACIONES) vacia[d] = 0;

  await col.updateOne({ _id: "caja_principal" }, { $set: vacia });

  return { ok: true, mensaje: "Dinero retirado.", retirado };
}

module.exports = {
  conectarMongo,
  inicializarSiHaceFalta,
  obtenerProductos,
  obtenerCaja,
  comprarProducto,
  reponerProducto,
  cambiarPrecio,
  meterCambio,
  sacarTodoElDinero,
};
