import { Routes } from '@angular/router';

import { cambiosSinGuardarGuard } from './core/guards/cambios-sin-guardar.guard';
import { rolGuard } from './core/guards/rol.guard';
import { sesionGuard } from './core/guards/sesion.guard';
import { visitanteGuard } from './core/guards/visitante.guard';
import { MARCA } from './core/marca';
import { ROLES_DE } from './core/sesion/modulos';

// Cada pantalla se carga cuando hace falta, para que el paquete inicial no
// arrastre las pantallas de administración.
export const routes: Routes = [
  {
    path: 'inicio-sesion',
    title: `Iniciar sesión · ${MARCA.nombre}`,
    canActivate: [visitanteGuard],
    loadComponent: () =>
      import('./features/inicio-sesion/inicio-sesion.page').then((m) => m.InicioSesionPage),
  },
  {
    path: 'registro',
    title: `Crear cuenta · ${MARCA.nombre}`,
    canActivate: [visitanteGuard],
    loadComponent: () => import('./features/registro/registro.page').then((m) => m.RegistroPage),
  },
  {
    path: 'recuperacion',
    title: `Recuperar contraseña · ${MARCA.nombre}`,
    loadComponent: () =>
      import('./features/recuperacion/recuperacion.page').then((m) => m.RecuperacionPage),
  },
  {
    path: 'restablecer',
    title: `Contraseña nueva · ${MARCA.nombre}`,
    loadComponent: () =>
      import('./features/restablecer/restablecer.page').then((m) => m.RestablecerPage),
  },
  // Sin guard: el enlace del correo funciona con sesión y sin ella (HU-20 RF-4)
  {
    path: 'verificacion',
    title: `Verificar el correo · ${MARCA.nombre}`,
    loadComponent: () =>
      import('./features/verificacion/verificacion.page').then((m) => m.VerificacionPage),
  },
  // La portada es la tienda, para todos (HU-09). El panel con los accesos de
  // cada rol pasa a /panel
  {
    path: '',
    pathMatch: 'full',
    title: MARCA.nombre,
    loadComponent: () => import('./features/portada/portada.page').then((m) => m.PortadaPage),
  },
  {
    path: 'catalogo',
    title: `Catálogo · ${MARCA.nombre}`,
    data: {
      descripcion:
        `Herramientas, hogar y jardín en ${MARCA.nombre}. Busque por nombre, filtre por categoría y vea el precio y si hay stock.`,
    },
    loadComponent: () => import('./features/catalogo/catalogo.page').then((m) => m.CatalogoPage),
  },
  // Los datos de la tienda y las dudas frecuentes (HU-33 RF-9): pública
  {
    path: 'ayuda',
    title: `Ayuda · ${MARCA.nombre}`,
    data: {
      descripcion:
        `Dónde está ${MARCA.nombre}, cuándo atiende y cómo escribirle. Cómo comprar, pagar, retirar, pedir un envío y devolver.`,
    },
    loadComponent: () => import('./features/ayuda/ayuda.page').then((m) => m.AyudaPage),
  },
  // El detalle de un producto (HU-10): público; el título lo pone la pantalla
  // con el nombre del producto
  {
    path: 'producto/:id',
    title: MARCA.nombre,
    loadComponent: () => import('./features/detalle/detalle.page').then((m) => m.DetallePage),
  },
  // El carrito es del Cliente (HU-11 RF-7): sin sesión, a iniciarla; el personal, a su panel
  {
    path: 'carrito',
    title: `Carrito · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { rol: 'CLIENTE' },
    loadComponent: () => import('./features/carrito/carrito.page').then((m) => m.CarritoPage),
  },
  // La confirmación del pedido (HU-12), del Cliente como el carrito
  {
    path: 'confirmar-pedido',
    title: `Confirmar pedido · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { rol: 'CLIENTE' },
    loadComponent: () => import('./features/confirmacion/confirmacion.page').then((m) => m.ConfirmacionPage),
  },
  // La lista de pedidos del Cliente (HU-14)
  {
    path: 'mis-pedidos',
    title: `Mis pedidos · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { rol: 'CLIENTE' },
    loadComponent: () => import('./features/mis-pedidos/mis-pedidos.page').then((m) => m.MisPedidosPage),
  },
  // La página del pedido (HU-12 RF-8): del Cliente
  {
    path: 'mis-pedidos/:id',
    title: `Pedido · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { rol: 'CLIENTE' },
    loadComponent: () => import('./features/pedido/pedido.page').then((m) => m.PedidoPage),
  },
  // Opinar sobre lo que recibió (HU-35)
  {
    path: 'opinar/:id',
    title: `Su opinión · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    canDeactivate: [cambiosSinGuardarGuard],
    data: { rol: 'CLIENTE' },
    loadComponent: () => import('./features/opinar/opinar.page').then((m) => m.OpinarPage),
  },
  // El comprobante de una compra del Cliente (HU-14 RF-10, RF-13)
  {
    path: 'mis-pedidos/:id/comprobante',
    title: `Comprobante · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { rol: 'CLIENTE' },
    loadComponent: () =>
      import('./features/comprobante-cliente/comprobante-cliente.page').then((m) => m.ComprobanteClientePage),
  },
  {
    path: 'panel',
    title: `Panel · ${MARCA.nombre}`,
    canActivate: [sesionGuard],
    loadComponent: () => import('./features/panel/panel.page').then((m) => m.PanelPage),
  },
  {
    path: 'mis-datos',
    title: `Mis datos · ${MARCA.nombre}`,
    canActivate: [sesionGuard],
    canDeactivate: [cambiosSinGuardarGuard],
    loadComponent: () => import('./features/mis-datos/mis-datos.page').then((m) => m.MisDatosPage),
  },
  {
    path: 'usuarios',
    title: `Usuarios · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.usuarios },
    loadComponent: () => import('./features/usuarios/usuarios.page').then((m) => m.UsuariosPage),
  },
  {
    path: 'categorias',
    title: `Categorías · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.categorias },
    loadComponent: () => import('./features/categorias/categorias.page').then((m) => m.CategoriasPage),
  },
  {
    path: 'descuentos',
    title: `Descuentos · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.descuentos },
    loadComponent: () => import('./features/descuentos/descuentos.page').then((m) => m.DescuentosPage),
  },
  // HU-35
  {
    path: 'opiniones',
    title: `Opiniones · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    canDeactivate: [cambiosSinGuardarGuard],
    data: { roles: ROLES_DE.opiniones },
    // Con una respuesta a medias, cambiar de filtro también pregunta
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () => import('./features/opiniones/opiniones.page').then((m) => m.OpinionesPage),
  },
  {
    path: 'productos',
    title: `Productos · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.productos },
    loadComponent: () => import('./features/productos/productos.page').then((m) => m.ProductosPage),
  },
  // «nuevo» o el número del producto: la misma pantalla, así al crear pasa a
  // editar sin volver a construirse
  {
    path: 'productos/:id',
    title: `Producto · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    canDeactivate: [cambiosSinGuardarGuard],
    data: { roles: ROLES_DE.productos },
    loadComponent: () => import('./features/producto/producto.page').then((m) => m.ProductoPage),
  },
  // «nuevo» o el número del grupo, como en el producto (HU-34)
  {
    path: 'variantes/:id',
    title: `Variantes · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    canDeactivate: [cambiosSinGuardarGuard],
    data: { roles: ROLES_DE.productos },
    loadComponent: () => import('./features/variantes/variantes.page').then((m) => m.VariantesPage),
  },
  {
    path: 'inventario',
    title: `Inventario · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.inventario },
    loadComponent: () => import('./features/inventario/inventario.page').then((m) => m.InventarioPage),
  },
  {
    path: 'inventario/:id',
    title: `Stock · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    canDeactivate: [cambiosSinGuardarGuard],
    data: { roles: ROLES_DE.inventario },
    loadComponent: () => import('./features/stock/stock.page').then((m) => m.StockPage),
  },
  {
    path: 'pedidos',
    title: `Pedidos · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.pedidos },
    loadComponent: () => import('./features/despacho/despacho.page').then((m) => m.DespachoPage),
  },
  {
    path: 'pedidos/:id',
    title: `Pedido · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.pedidos },
    loadComponent: () => import('./features/despacho-pedido/despacho-pedido.page').then((m) => m.DespachoPedidoPage),
  },
  // La venta del mostrador (HU-23): la registran el Empleado y el Administrador; el comprobante lo ve el personal
  {
    path: 'ventas/nueva',
    title: `Nueva venta · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.ventas },
    // HU-23 RF-33: con líneas armadas o un QR a la vista, pregunta antes de salir
    canDeactivate: [cambiosSinGuardarGuard],
    loadComponent: () => import('./features/venta/venta.page').then((m) => m.VentaPage),
  },
  {
    path: 'ventas/:id',
    title: `Comprobante · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.pedidos },
    loadComponent: () => import('./features/comprobante/comprobante.page').then((m) => m.ComprobantePage),
  },
  // La caja de cada Empleado y sus cierres (HU-27)
  {
    path: 'caja',
    title: `Caja · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.caja },
    loadComponent: () => import('./features/caja/caja.page').then((m) => m.CajaPage),
  },
  {
    path: 'caja/:id',
    title: `Caja · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.caja },
    loadComponent: () => import('./features/caja/caja-ficha.page').then((m) => m.CajaFichaPage),
  },
  // Los proveedores y las compras (HU-32): el Contador los ve y registra solo el Administrador
  {
    path: 'proveedores',
    title: `Proveedores · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.compras },
    loadComponent: () => import('./features/proveedores/proveedores.page').then((m) => m.ProveedoresPage),
  },
  {
    path: 'compras',
    title: `Compras · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.compras },
    loadComponent: () => import('./features/compras/compras.page').then((m) => m.ComprasPage),
  },
  {
    path: 'compras/nueva',
    title: `Registrar compra · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    canDeactivate: [cambiosSinGuardarGuard],
    data: { roles: ['ADMINISTRADOR'] },
    loadComponent: () => import('./features/compras/nueva-compra.page').then((m) => m.NuevaCompraPage),
  },
  {
    path: 'compras/:id',
    title: `Compra · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.compras },
    loadComponent: () => import('./features/compras/compra.page').then((m) => m.CompraPage),
  },
  // HU-33 RF-1
  {
    path: 'datos-de-la-tienda',
    title: `Datos de la tienda · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    canDeactivate: [cambiosSinGuardarGuard],
    data: { roles: ROLES_DE.tienda },
    loadComponent: () => import('./features/datos-tienda/datos-tienda.page').then((m) => m.DatosTiendaPage),
  },
  // Los reportes: el Contador y el Administrador; el Empleado no (HU-18 RF-1)
  {
    path: 'reportes',
    title: `Reportes · ${MARCA.nombre}`,
    canActivate: [rolGuard],
    data: { roles: ROLES_DE.reportes },
    loadComponent: () => import('./features/reportes/reportes.page').then((m) => m.ReportesPage),
  },
  // Una dirección que no existe lo dice, en vez de volver a la portada sin avisar (revisión total)
  {
    path: '**',
    title: `Página no encontrada · ${MARCA.nombre}`,
    data: { indexar: false },
    loadComponent: () => import('./features/no-encontrada/no-encontrada.page').then((m) => m.NoEncontradaPage),
  },
];
