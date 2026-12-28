/*
 * Barra del panel, arriba a la derecha: buscador (Ctrl+K / ⌘K), favoritos y guía.
 * Va aparte de Medusa (se inyecta en el panel al compilarlo: ver «admin.vite» en medusa-config.ts), así que
 * las actualizaciones de Medusa no la rompen. JavaScript sin dependencias.
 *
 * - Buscador: páginas del panel, pedidos (por número o email), productos y clientes.
 * - Favoritos: se guardan en tu usuario (te siguen en cualquier ordenador).
 * - Tienda: con varias tiendas, eliges una y el panel muestra solo lo suyo (productos, pedidos y las
 *   páginas propias). Se guarda en tu usuario y en localStorage «bp-tienda»; las páginas la leen con
 *   src/admin/lib/tienda.ts y se enteran del cambio por el evento «bp-tienda».
 */
(() => {
  if (window.__barraPanel) return;
  window.__barraPanel = true;

  const BASE = "/app";
  const PAGINAS = [
    ["Números", "/numeros", "ventas métricas estadísticas inicio"],
    ["Pedidos", "/orders", "ventas compras orders"],
    ["Devoluciones", "/devoluciones", "cancelaciones reembolsos"],
    ["Facturas", "/facturas", "gestoría iva trimestre"],
    ["Productos", "/products", "catálogo products"],
    ["Stock bajo", "/stock", "agotado inventario reponer"],
    ["Importar productos", "/importar", "excel csv plantilla precios"],
    ["Reseñas", "/resenas", "opiniones valoraciones"],
    ["Lista de espera", "/lista-espera", "avisar agotado"],
    ["Inventario", "/inventory", "stock almacén inventory"],
    ["Clientes", "/customers", "customers compradores"],
    ["Cestas abandonadas", "/cestas", "carritos recordatorio"],
    ["Profesionales", "/profesionales", "peluquerías mayorista solicitudes nif precios"],
    ["Newsletter", "/newsletter", "suscriptores emails boletín cupón bienvenida"],
    ["Promociones", "/promotions", "descuentos códigos cupones"],
    ["Crea tu set", "/sets", "packs lotes descuento varios productos niveles"],
    ["Regalo por importe", "/regalo", "obsequio muestra gratis"],
    ["Listas de precios", "/price-lists", "ofertas rebajas"],
    ["Guía", "/guia", "ayuda manual cómo"],
    ["Configuración", "/settings", "ajustes settings"],
    ["Emails", "/settings/emails", "plantillas correos"],
    ["Copias de seguridad", "/settings/copias", "backup restaurar"],
    ["Usuarios", "/settings/users", "equipo invitar"],
    ["Perfil e idioma", "/settings/profile", "idioma language español contraseña"],
    ["Regiones", "/settings/regions", "países impuestos"],
    ["Ubicaciones y envíos", "/settings/locations", "transportistas envío almacén"],
  ];

  // ---------- utilidades ----------
  const sinTildes = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const el = (tag, attrs = {}, ...hijos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "on") for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
      else if (k === "html") e.innerHTML = v;
      else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v);
    }
    for (const h of hijos.flat()) if (h !== null && h !== undefined && h !== false) e.append(h.nodeType ? h : String(h));
    return e;
  };
  const rutaActual = () => location.pathname.replace(/^\/app/, "") || "/";
  const ir = (ruta) => {
    history.pushState({}, "", BASE + ruta);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };
  const api = async (ruta, opciones = {}) => {
    const r = await fetch(ruta, { credentials: "include", headers: { "Content-Type": "application/json" }, ...opciones });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  };
  const eur = (n) => (typeof n === "number" ? n.toLocaleString("es-ES", { style: "currency", currency: "EUR" }) : "");
  const tituloPagina = () => {
    const h = document.querySelector("main h1, h1");
    const p = PAGINAS.find(([, r]) => r === rutaActual());
    return (h && h.textContent.trim()) || (p && p[0]) || rutaActual();
  };

  const ICONOS = {
    buscar: '<svg width="15" height="15" viewBox="0 0 15 15" fill="none"><circle cx="6.5" cy="6.5" r="4.75" stroke="currentColor" stroke-width="1.5"/><path d="M10 10l3.5 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    estrella: '<svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M7.5 1.75l1.7 3.6 3.9.5-2.85 2.7.72 3.9L7.5 10.6l-3.47 1.85.72-3.9L1.9 5.85l3.9-.5 1.7-3.6z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    estrellaLlena: '<svg width="15" height="15" viewBox="0 0 15 15"><path d="M7.5 1.75l1.7 3.6 3.9.5-2.85 2.7.72 3.9L7.5 10.6l-3.47 1.85.72-3.9L1.9 5.85l3.9-.5 1.7-3.6z" fill="currentColor"/></svg>',
    tienda: '<svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M2 5.5l1-3h9l1 3M2 5.5h11M2 5.5c0 1 .7 1.75 1.6 1.75S5.25 6.5 5.25 5.5c0 1 .7 1.75 1.65 1.75s1.6-.75 1.6-1.75c0 1 .7 1.75 1.65 1.75S11.75 6.5 11.75 5.5M3 7.25V12.5h9V7.25" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    flecha: '<svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2.5 4l2.5 2.5L7.5 4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    guia: '<svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M2 3c1.8-.9 3.7-.9 5.5.4C9.3 2.1 11.2 2.1 13 3v9c-1.8-.9-3.7-.9-5.5.4C5.7 11.1 3.8 11.1 2 12V3z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M7.5 3.4v9" stroke="currentColor" stroke-width="1.3"/></svg>',
  };

  // ---------- estilos ----------
  document.head.append(
    el("style", {}, `
      .bp-barra{position:fixed;top:10px;right:96px;z-index:60;display:flex;gap:4px;font:13px/1.4 Inter,system-ui,sans-serif}
      .bp-btn{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px;border-radius:8px;border:1px solid transparent;background:transparent;color:#52525b;cursor:pointer}
      .bp-btn:hover,.bp-btn[aria-expanded=true]{background:#f4f4f5;color:#18181b}
      .bp-tecla{font-size:11px;padding:1px 5px;border:1px solid #e4e4e7;border-radius:5px;color:#71717a}
      .bp-menu{position:absolute;top:38px;right:0;width:300px;background:#fff;border:1px solid #e4e4e7;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.12);padding:6px}
      .bp-compacta .bp-texto,.bp-compacta .bp-tecla{display:none}
      .bp-btn.bp-filtrado{background:#eef2ff;color:#3730a3}
      .dark .bp-btn.bp-filtrado{background:#1e1b4b;color:#c7d2fe}
      .bp-btn .bp-nombre{max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .bp-item[aria-checked=true]{font-weight:600}
      .bp-item[aria-checked=true]::after{content:"✓";margin-left:auto}
      .bp-menu h3{margin:6px 8px;font-size:12px;font-weight:500;color:#71717a}
      .bp-item{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:7px 8px;border:0;border-radius:8px;background:transparent;color:#18181b;text-align:left;cursor:pointer}
      .bp-item:hover,.bp-item[aria-selected=true]{background:#f4f4f5}
      .bp-sub{color:#71717a;font-size:12px}
      .bp-quitar{border:0;background:transparent;color:#a1a1aa;cursor:pointer;padding:0 4px;font-size:15px}
      .bp-vacio{padding:8px;color:#71717a}
      .bp-fondo{position:fixed;inset:0;z-index:70;background:rgba(24,24,27,.35);display:flex;justify-content:center;align-items:flex-start;padding-top:12vh}
      .bp-paleta{width:min(620px,92vw);background:#fff;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.25);overflow:hidden;font:14px/1.4 Inter,system-ui,sans-serif}
      .bp-paleta input{width:100%;border:0;border-bottom:1px solid #e4e4e7;padding:16px 18px;font-size:16px;outline:none;background:transparent;color:#18181b}
      .bp-lista{max-height:55vh;overflow:auto;padding:6px}
      .bp-pie{display:flex;gap:14px;padding:8px 14px;border-top:1px solid #e4e4e7;color:#71717a;font-size:12px}
      .dark .bp-btn{color:#a1a1aa}.dark .bp-btn:hover,.dark .bp-btn[aria-expanded=true]{background:#27272a;color:#fafafa}
      .dark .bp-menu,.dark .bp-paleta{background:#18181b;border-color:#27272a}
      .dark .bp-item{color:#fafafa}.dark .bp-item:hover,.dark .bp-item[aria-selected=true]{background:#27272a}
      .dark .bp-paleta input{color:#fafafa;border-color:#27272a}.dark .bp-pie{border-color:#27272a}.dark .bp-tecla{border-color:#3f3f46}
      @media (max-width:767px){.bp-barra{right:56px}.bp-btn .bp-texto,.bp-btn .bp-tecla{display:none}}
    `)
  );

  // ---------- favoritos (en el usuario, con copia local) ----------
  let usuario = null;
  let favoritos = [];
  try {
    favoritos = JSON.parse(localStorage.getItem("panel-favoritos") || "[]");
  } catch {}
  const cargarFavoritos = async () => {
    try {
      const { user } = await api("/admin/users/me");
      usuario = user;
      if (Array.isArray(user.metadata?.favoritos)) favoritos = user.metadata.favoritos;
    } catch {}
  };
  const guardarEnUsuario = async (cambios) => {
    if (!usuario) return;
    try {
      const metadata = { ...(usuario.metadata || {}), ...cambios };
      await api(`/admin/users/${usuario.id}`, { method: "POST", body: JSON.stringify({ metadata }) });
      usuario.metadata = metadata;
    } catch {}
  };
  const guardarFavoritos = async () => {
    try {
      localStorage.setItem("panel-favoritos", JSON.stringify(favoritos));
    } catch {}
    await guardarEnUsuario({ favoritos });
  };

  // ---------- tienda elegida ----------
  let tiendas = [];
  const leerTienda = () => {
    try {
      return localStorage.getItem("bp-tienda") || "";
    } catch {
      return "";
    }
  };
  let tienda = leerTienda();
  // Productos y pedidos de Medusa ya filtran por canal de venta si la dirección lleva ?sales_channel_id=…
  const LISTAS_MEDUSA = ["/products", "/orders"];
  const aplicarEnLista = (antes) => {
    if (!LISTAS_MEDUSA.includes(rutaActual())) return;
    const url = new URL(location.href);
    const actual = url.searchParams.get("sales_channel_id") || "";
    let nuevo = actual;
    if (tienda && actual !== tienda) nuevo = tienda;
    // Al pasar a «Todas», quita el filtro solo si lo habíamos puesto nosotros.
    if (!tienda && actual && actual === antes) nuevo = "";
    if (nuevo === actual) return;
    nuevo ? url.searchParams.set("sales_channel_id", nuevo) : url.searchParams.delete("sales_channel_id");
    url.searchParams.delete("offset");
    history.replaceState(history.state, "", url.pathname + url.search);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };
  const elegirTienda = (id) => {
    const antes = tienda;
    tienda = id;
    try {
      id ? localStorage.setItem("bp-tienda", id) : localStorage.removeItem("bp-tienda");
    } catch {}
    pintarTienda();
    aplicarEnLista(antes);
    window.dispatchEvent(new Event("bp-tienda"));
    guardarEnUsuario({ tienda: id || null });
  };
  const cargarTiendas = async () => {
    try {
      const { sales_channels } = await api("/admin/sales-channels?limit=50&fields=id,name&order=name");
      tiendas = sales_channels || [];
    } catch {
      tiendas = [];
    }
    // La guardada en el usuario manda (así te sigue en otro ordenador).
    const delUsuario = usuario?.metadata?.tienda;
    if (delUsuario !== undefined && (delUsuario || "") !== tienda && (!delUsuario || tiendas.some((t) => t.id === delUsuario))) {
      tienda = delUsuario || "";
      try {
        tienda ? localStorage.setItem("bp-tienda", tienda) : localStorage.removeItem("bp-tienda");
      } catch {}
      window.dispatchEvent(new Event("bp-tienda"));
    }
    if (tienda && !tiendas.some((t) => t.id === tienda)) elegirTienda("");
    pintarTienda();
    aplicarEnLista("");
  };

  // ---------- barra ----------
  const barra = el("div", { class: "bp-barra", role: "toolbar", "aria-label": "Atajos del panel" });
  const esMac = /Mac|iPhone|iPad/.test(navigator.platform);
  const bBuscar = el("button", { class: "bp-btn", type: "button", title: "Buscar (Ctrl+K)", on: { click: () => abrirPaleta() } });
  bBuscar.innerHTML = `${ICONOS.buscar}<span class="bp-texto">Buscar</span><span class="bp-tecla">${esMac ? "⌘" : "Ctrl"} K</span>`;
  const bFav = el("button", { class: "bp-btn", type: "button", title: "Favoritos", "aria-expanded": "false", "aria-haspopup": "menu" });
  bFav.innerHTML = `${ICONOS.estrella}<span class="bp-texto">Favoritos</span>`;
  const bGuia = el("button", { class: "bp-btn", type: "button", title: "Guía de uso", on: { click: () => ir("/guia") } });
  bGuia.innerHTML = `${ICONOS.guia}<span class="bp-texto">Guía</span>`;
  const envFav = el("div", { style: "position:relative" }, bFav);
  const bTienda = el("button", { class: "bp-btn", type: "button", "aria-haspopup": "menu", "aria-expanded": "false" });
  const envTienda = el("div", { style: "position:relative;display:none" }, bTienda);
  barra.append(envTienda, bBuscar, envFav, bGuia);

  /** Página en la que se abrió el último menú. */
  let rutaMenu = "";
  let menuTienda = null;
  const cerrarMenuTienda = () => {
    menuTienda?.remove();
    menuTienda = null;
    bTienda.setAttribute("aria-expanded", "false");
  };
  function pintarTienda() {
    // Con una sola tienda no hace falta elegir.
    envTienda.style.display = tiendas.length > 1 ? "" : "none";
    const nombre = tiendas.find((t) => t.id === tienda)?.name;
    bTienda.innerHTML = `${ICONOS.tienda}<span class="bp-texto bp-nombre">${nombre ? nombre.replace(/[<>&]/g, "") : "Todas las tiendas"}</span>${ICONOS.flecha}`;
    bTienda.title = nombre ? `Viendo solo ${nombre}. Pulsa para cambiar de tienda` : "Elegir tienda";
    bTienda.setAttribute("aria-label", nombre ? `Tienda: ${nombre}` : "Tienda: todas");
    bTienda.classList.toggle("bp-filtrado", !!nombre);
  }
  const abrirMenuTienda = () => {
    rutaMenu = location.pathname;
    cerrarMenu();
    const opcion = (id, nombre) =>
      el(
        "button",
        { class: "bp-item", type: "button", role: "menuitemradio", "aria-checked": String(tienda === id), on: { click: (e) => (e.stopPropagation(), cerrarMenuTienda(), elegirTienda(id)) } },
        el("span", {}, nombre)
      );
    menuTienda = el(
      "div",
      { class: "bp-menu", role: "menu", "aria-label": "Tienda" },
      el("h3", {}, "Ver en el panel"),
      opcion("", "Todas las tiendas"),
      tiendas.map((t) => opcion(t.id, t.name)),
      el("div", { class: "bp-vacio", style: "padding:6px 8px 4px" }, "Filtra productos, pedidos, stock, cestas, newsletter, devoluciones, facturas, reseñas, lista de espera y números.")
    );
    envTienda.append(menuTienda);
    bTienda.setAttribute("aria-expanded", "true");
  };
  bTienda.addEventListener("click", (e) => {
    e.stopPropagation();
    menuTienda ? cerrarMenuTienda() : abrirMenuTienda();
  });
  document.addEventListener("click", (e) => menuTienda && !envTienda.contains(e.target) && cerrarMenuTienda());

  let menu = null;
  const cerrarMenu = () => {
    menu?.remove();
    menu = null;
    bFav.setAttribute("aria-expanded", "false");
  };
  const pintarMenu = () => {
    rutaMenu = location.pathname;
    menu?.remove();
    const ruta = rutaActual();
    const yaEsta = favoritos.some((f) => f.ruta === ruta);
    menu = el(
      "div",
      { class: "bp-menu", role: "menu" },
      el("h3", {}, "Favoritos"),
      favoritos.length
        ? favoritos.map((f, i) =>
            el(
              "div",
              { class: "bp-item", role: "menuitem", tabindex: "0", on: { click: () => (cerrarMenu(), ir(f.ruta)), keydown: (e) => e.key === "Enter" && (cerrarMenu(), ir(f.ruta)) } },
              el("span", {}, f.titulo),
              el("button", {
                class: "bp-quitar",
                type: "button",
                title: "Quitar de favoritos",
                "aria-label": `Quitar ${f.titulo} de favoritos`,
                on: { click: (e) => (e.stopPropagation(), favoritos.splice(i, 1), guardarFavoritos(), pintarMenu()) },
              }, "×")
            )
          )
        : el("div", { class: "bp-vacio" }, "Aún no tienes favoritos. Añade las páginas que más uses."),
      el("hr", { style: "border:0;border-top:1px solid #e4e4e7;margin:6px 0" }),
      el(
        "button",
        {
          class: "bp-item",
          type: "button",
          on: {
            click: (e) => {
              e.stopPropagation(); // el menú se vuelve a pintar: sin esto, el clic "de fuera" lo cerraría
              if (yaEsta) favoritos = favoritos.filter((f) => f.ruta !== ruta);
              else favoritos.push({ titulo: tituloPagina(), ruta });
              guardarFavoritos();
              pintarMenu();
            },
          },
        },
        el("span", {}, yaEsta ? "Quitar esta página de favoritos" : "Añadir esta página a favoritos"),
        el("span", { class: "bp-sub", html: yaEsta ? ICONOS.estrellaLlena : ICONOS.estrella })
      )
    );
    envFav.append(menu);
    bFav.setAttribute("aria-expanded", "true");
  };
  bFav.addEventListener("click", (e) => {
    e.stopPropagation();
    cerrarMenuTienda();
    menu ? cerrarMenu() : pintarMenu();
  });
  document.addEventListener("click", (e) => menu && !envFav.contains(e.target) && cerrarMenu());

  // ---------- paleta Ctrl+K ----------
  let paleta = null;
  const abrirPaleta = () => {
    if (paleta) return;
    let resultados = [];
    let sel = 0;
    let temporizador = null;
    let peticion = 0;
    const input = el("input", { type: "text", placeholder: "Busca una página, un pedido (nº o email), un producto o un cliente…", "aria-label": "Buscar en el panel", autocomplete: "off" });
    const lista = el("div", { class: "bp-lista", role: "listbox" });
    const cerrar = () => {
      paleta?.remove();
      paleta = null;
    };
    const abrir = (r) => {
      cerrar();
      ir(r.ruta);
    };
    const pintar = () => {
      lista.replaceChildren();
      if (!resultados.length) return lista.append(el("div", { class: "bp-vacio" }, input.value ? "Sin resultados." : "Escribe para buscar."));
      let grupo = "";
      resultados.forEach((r, i) => {
        if (r.grupo !== grupo) {
          grupo = r.grupo;
          lista.append(el("h3", { style: "margin:8px 8px 4px;font-size:12px;font-weight:500;color:#71717a" }, grupo));
        }
        lista.append(
          el(
            "div",
            { class: "bp-item", role: "option", "aria-selected": String(i === sel), on: { click: () => abrir(r), mousemove: () => sel !== i && ((sel = i), pintar()) } },
            el("span", {}, r.titulo),
            r.sub ? el("span", { class: "bp-sub" }, r.sub) : null
          )
        );
      });
      lista.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
    };
    // Páginas y favoritos al momento (así Enter abre lo que se ve); pedidos y demás, al dejar de escribir.
    const buscarLocal = () => {
      const q = input.value.trim();
      const n = sinTildes(q);
      const coincide = (texto) => n.split(/\s+/).every((p) => sinTildes(texto).includes(p));
      const fav = favoritos.filter((f) => !q || coincide(f.titulo)).map((f) => ({ grupo: "Favoritos", titulo: f.titulo, ruta: f.ruta }));
      const pags = PAGINAS.filter(([t, , k]) => !q || coincide(`${t} ${k}`)).map(([t, r]) => ({ grupo: "Páginas", titulo: t, ruta: r }));
      resultados = [...fav, ...pags].slice(0, q ? 12 : 30);
      sel = 0;
      pintar();
    };
    const buscar = async () => {
      const q = input.value.trim();
      if (q.length < 2) return;
      const mia = ++peticion;
      const qs = encodeURIComponent(q.replace(/^#/, ""));
      const [pedidos, productos, clientes] = await Promise.all([
        api(`/admin/orders?q=${qs}&limit=5&fields=id,display_id,email,total,created_at`).then((d) => d.orders).catch(() => []),
        api(`/admin/products?q=${qs}&limit=5&fields=id,title,status`).then((d) => d.products).catch(() => []),
        api(`/admin/customers?q=${qs}&limit=5&fields=id,email,first_name,last_name`).then((d) => d.customers).catch(() => []),
      ]);
      if (mia !== peticion || !paleta) return;
      resultados = [
        ...resultados,
        ...pedidos.map((o) => ({ grupo: "Pedidos", titulo: `Pedido nº ${o.display_id}`, sub: [o.email, eur(o.total)].filter(Boolean).join(" · "), ruta: `/orders/${o.id}` })),
        ...productos.map((p) => ({ grupo: "Productos", titulo: p.title, sub: p.status === "published" ? "" : "Borrador", ruta: `/products/${p.id}` })),
        ...clientes.map((c) => ({ grupo: "Clientes", titulo: [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email, sub: c.email, ruta: `/customers/${c.id}` })),
      ];
      pintar();
    };
    input.addEventListener("input", () => {
      peticion++;
      buscarLocal();
      clearTimeout(temporizador);
      temporizador = setTimeout(buscar, 180);
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") (sel = Math.min(sel + 1, resultados.length - 1)), pintar(), e.preventDefault();
      else if (e.key === "ArrowUp") (sel = Math.max(sel - 1, 0)), pintar(), e.preventDefault();
      else if (e.key === "Enter" && resultados[sel]) abrir(resultados[sel]);
      else if (e.key === "Escape") cerrar();
    });
    paleta = el(
      "div",
      { class: "bp-fondo", on: { mousedown: (e) => e.target === paleta && cerrar() } },
      el(
        "div",
        { class: "bp-paleta", role: "dialog", "aria-modal": "true", "aria-label": "Buscar en el panel" },
        input,
        lista,
        el("div", { class: "bp-pie" }, el("span", {}, "↑ ↓ moverse"), el("span", {}, "Enter abrir"), el("span", {}, "Esc cerrar"))
      )
    );
    document.body.append(paleta);
    input.focus();
    buscarLocal();
  };

  // Ctrl+K / ⌘K abre nuestro buscador (antes que el de Medusa).
  window.addEventListener(
    "keydown",
    (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        e.stopImmediatePropagation();
        paleta ? paleta.querySelector("input").focus() : abrirPaleta();
      }
    },
    true
  );

  // Solo con sesión iniciada (no en la pantalla de entrar).
  const fuera = () => /^\/app\/(login|reset-password|invite)/.test(location.pathname);
  const sincronizar = () => {
    if (fuera()) barra.remove();
    else if (!barra.isConnected) {
      document.body.append(barra);
      cargarFavoritos().then(cargarTiendas);
    }
  };
  // Se coloca justo a la izquierda de los iconos de Medusa de arriba a la derecha (personalizar, avisos).
  // Se mide en vez de usar una distancia fija: con la barra de desplazamiento de Windows, el zoom
  // o la escala de pantalla, esos iconos se mueven.
  const colocar = () => {
    if (!barra.isConnected) return;
    const ancho = document.documentElement.clientWidth;
    let izquierda = Infinity;
    let centro = 0;
    for (const e of document.querySelectorAll("button, a")) {
      if (barra.contains(e) || e.closest(".bp-paleta")) continue;
      const r = e.getBoundingClientRect();
      if (!r.width || r.top > 60 || r.bottom < 0 || r.left < ancho * 0.55) continue;
      if (r.left < izquierda) {
        izquierda = r.left;
        centro = r.top + r.height / 2;
      }
    }
    if (izquierda === Infinity) return;
    const derecha = Math.max(8, Math.round(ancho - izquierda + 12));
    const top = Math.max(4, Math.round(centro - barra.offsetHeight / 2));
    if (barra.style.right !== `${derecha}px`) barra.style.right = `${derecha}px`;
    if (barra.style.top !== `${top}px`) barra.style.top = `${top}px`;
    // Si no cabe con los textos (pantalla estrecha o mucho zoom), solo iconos: el nombre sale al pasar el ratón.
    barra.classList.remove("bp-compacta");
    const lateral = document.querySelector("aside")?.getBoundingClientRect().right || 0;
    const libre = izquierda - 12 - lateral;
    if (barra.offsetWidth > Math.max(0, libre) * 0.6) barra.classList.add("bp-compacta");
  };
  window.addEventListener("resize", colocar);

  const iniciar = () => {
    sincronizar();
    colocar();
    let ultima = location.pathname;
    setInterval(() => {
      colocar();
      if (location.pathname !== ultima) {
        ultima = location.pathname;
        // Un menú abierto ya en esta página (antes de que se notara el cambio) se queda abierto.
        if (rutaMenu !== ultima) {
          cerrarMenu();
          cerrarMenuTienda();
        }
        sincronizar();
        aplicarEnLista("");
      }
    }, 400);
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", iniciar) : iniciar();
})();
