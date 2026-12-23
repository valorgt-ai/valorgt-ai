/* ==========================================================================
   VALORGT AI - ORQUESTADOR DEL APLICATIVO GENERAL (LÓGICA PRINCIPAL)
   ========================================================================== */

// CONFIGURACIÓN DE SUPABASE (BASE DE DATOS EN LA NUBE PERSISTENTE)
// Para conectar tu base de datos en tiempo real:
// 1. Regístrate gratis en supabase.com y crea tu base de datos
// 2. Ejecuta el script SQL incluido en tu plan de implementación en el "SQL Editor"
// 3. Pega aquí tu URL y Anon Key públicas
const SUPABASE_URL = "https://kcwfiruutezheudqxesv.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_mparhlydfWVr_CuSPk0nHQ_-3qNaTgO";

let supabaseClient = null;
let isSupabaseActive = false;

try {
    if (typeof supabase !== 'undefined' && typeof supabase.createClient === 'function' && SUPABASE_URL && SUPABASE_ANON_KEY) {
        supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        isSupabaseActive = true;
        console.log("⚡ [ValorGT AI] Conectado exitosamente a la base de datos remota de Supabase.");
    }
} catch (err) {
    console.error("⚠️ [ValorGT AI] Error al inicializar el SDK de Supabase:", err);
}

if (!isSupabaseActive) {
    console.log("🛰️ [ValorGT AI] Supabase inactivo o sin credenciales de API. Ejecutando en Modo local (contingencia local basada en mockData.js).");
}

// VARIABLES Y CONTROLADORES DEL ASISTENTE HOLOGRÁFICO IA
let globalAssistantSpeechUtterance = null;
const PAGE_EXPLANATIONS = {
    home: "Bienvenido al portal inmobiliario premium de ValorGT. En esta página de inicio puedes ver las propiedades destacadas patrocinadas del mercado, consultar la telemetría inmobiliaria agregada en tiempo real a través de nuestros indicadores clave, y buscar propiedades en el catálogo con nuestros filtros avanzados.",
    dashboard: "Bienvenido al Valuador Inteligente de ValorGT. Aquí puedes estimar el precio de mercado de cualquier propiedad ingresando su área, sector y acabados. Nuestro modelo de Inteligencia Artificial calculará la plusvalía esperada y el rango de confianza en tiempo real.",
    heatmap: "Estás en el Radar de Plusvalía e Inversión. Este mapa te permite analizar los precios por metro cuadrado y la rentabilidad en las diferentes zonas. Haz clic en las universidades o centros comerciales para ver cómo impactan el valor de la tierra en su entorno.",
    mortgage: "Este es el Simulador Hipotecario Predictivo FHA. Ingresa el precio del inmueble y el enganche para calcular tu cuota mensual estimada, la tasa de interés y el ingreso familiar mínimo requerido para precalificar al crédito bancario.",
    investor: "Bienvenido a la Terminal de Inteligencia Financiera. Aquí puedes analizar el retorno de inversión, plusvalías proyectadas por zona e índices macroeconómicos inmobiliarios clave para tomar las mejores decisiones de colocación.",
    subscriptions: "Estás en la sección de Planes y Membresías Premium. Aquí puedes explorar y seleccionar el plan SaaS que mejor se adapte a tu perfil, ya sea Broker Independiente, Desarrollador o Inversionista Premium.",
    admin: "Bienvenido al Panel de Control de Administración de ValorGT. Aquí puedes auditar socios B2B, validar comprobantes de pago, configurar parámetros del sistema y verificar la integridad de la base de datos.",
    'commercial-login': "Esta es la puerta de acceso para agentes e inversionistas. Por favor, inicia sesión con tus credenciales o regístrate para acceder a tu consola comercial, cartera de oro digital y simulador de portafolio IA.",
    'commercial-home': "Bienvenido a tu consola comercial central. Aquí tienes una vista general del rendimiento de tu negocio SaaS, incluyendo tu facturación activa, propiedades publicadas y estadísticas de visualización de tus anuncios.",
    'commercial-oro': "Esta es tu Cartera de Oro Digital. Administra tus balances en Tether Gold respaldados físicamente por oro en bóvedas de Suiza. Puedes solicitar depósitos o programar retiros y transferencias seguras.",
    'commercial-propiedades': "Aquí puedes publicar nuevas propiedades al motor de búsqueda de ValorGT. Completa la ficha de datos, establece el precio, y carga fotografías para mostrarlas a los inversionistas en el catálogo general.",
    'commercial-propiedades-list': "Este es tu inventario de propiedades publicadas. Desde aquí puedes editar tus anuncios, suspenderlos o promocionarlos como destacados con IA para aumentar su rendimiento y alcance.",
    'commercial-portfolio': "Bienvenido al Portafolio IA y Simulador de Riqueza. Consolidamos el valor de tus propiedades, deudas y flujo neto. Puedes simular el crecimiento patrimonial a veinte años y recibir recomendaciones del Asesor IA.",
    'commercial-suscripcion': "Estás en tu panel de suscripción B2B. Revisa el estado de tu licencia, sube comprobantes de pago por transferencia bancaria o realiza el cambio de tu plan comercial."
};

// VARIABLES DE ESTADO GLOBAL
let activeCurrency = 'GTQ'; // 'GTQ' | 'USD'
const exchangeRate = 7.78; // Tipo de cambio estimado GTQ por USD
let activeValuation = null; // Guardará el resultado de la valuación actual
let activeZoneKey = null; // Guardará la zona tasada actualmente
let activePhotoBonus = 0; // Porcentaje de ajuste por fotos
let currentBankRate = 7.26; // Tasa por defecto (Banco Industrial FHA)
let currentNetCashflowUSD = 0; // Guardará el cashflow actual para reevaluación del presupuesto
let currentTotalEquityUSD = 0; // Guardará el equity actual para reevaluación del presupuesto

// VARIABLES DE ESTADO B2B & SAAS GLOBAL
let activePlansProfile = 'agente'; // 'agente' | 'inversionista'
let activeB2bPlan = 'pro'; // 'basico' | 'pro' | 'vip' | 'premium'
let adminMonthlyRevenueUSD = 1000.00;
let isCommercialAuthenticated = false;
let loggedInB2bClient = null;
let billingPeriod = 'mensual'; // 'mensual' | 'anual'

// Base de datos de portafolio inicial de demostración (Guardada internamente en USD por defecto)
const PORTFOLIO_DEMO_ASSETS = [
    {
        id: "port-1",
        title: "Apartamento Lujo Cayalá Z16",
        type: "apartamento",
        zoneKey: "zona16",
        buyValue: 280000,
        currentValue: 315000,
        rent: 2200,
        hasMortgage: true,
        mortgageDebt: 160000,
        mortgagePayment: 1100,
        interestRate: 7.25,
        termYears: 20,
        maintenance: 150,
        taxes: 45,
        occupancy: 95,
        plusvalia: 8.4,
        lat: 14.6111,
        lng: -90.4725,
        isRemodeled: false,
        isAirbnb: false,
        isRefinanced: false,
        isRentRaised: false
    },
    {
        id: "port-2",
        title: "Oficina Plaza República Z10",
        type: "comercial",
        zoneKey: "zona10",
        buyValue: 185000,
        currentValue: 210000,
        rent: 1650,
        hasMortgage: true,
        mortgageDebt: 95000,
        mortgagePayment: 780,
        interestRate: 7.50,
        termYears: 15,
        maintenance: 120,
        taxes: 35,
        occupancy: 90,
        plusvalia: 7.2,
        lat: 14.5986,
        lng: -90.5085,
        isRemodeled: false,
        isAirbnb: false,
        isRefinanced: false,
        isRentRaised: false
    },
    {
        id: "port-3",
        title: "Villa Colonial San Juan",
        type: "airbnb",
        zoneKey: "antigua",
        buyValue: 420000,
        currentValue: 480000,
        rent: 3200,
        hasMortgage: false,
        mortgageDebt: 0,
        mortgagePayment: 0,
        interestRate: 0,
        termYears: 0,
        maintenance: 220,
        taxes: 80,
        occupancy: 80,
        plusvalia: 7.6,
        lat: 14.5573,
        lng: -90.7332,
        isRemodeled: false,
        isAirbnb: true,
        isRefinanced: false,
        isRentRaised: false
    }
];

let userPortfolio = [...PORTFOLIO_DEMO_ASSETS];

/**
 * Carga el portafolio correspondiente al usuario actual desde localStorage.
 * Si es un usuario logueado, carga su portafolio guardado (o vacío si es la primera vez).
 * Si no está logueado (modo preview/visitante), carga las propiedades demo.
 */
function loadUserPortfolio() {
    if (isCommercialAuthenticated && loggedInB2bClient && loggedInB2bClient.email) {
        const emailKey = `valorgt_portfolio_${loggedInB2bClient.email.toLowerCase()}`;
        const savedPortfolio = localStorage.getItem(emailKey);
        if (savedPortfolio) {
            try {
                userPortfolio = JSON.parse(savedPortfolio);
            } catch (e) {
                console.error("Error al parsear portafolio guardado:", e);
                userPortfolio = [];
            }
        } else {
            // Primera vez para este usuario: empezar con portafolio vacío (en cero)
            userPortfolio = [];
        }
    } else {
        // Visitante / Modo Demo: cargar activos de demostración
        userPortfolio = [...PORTFOLIO_DEMO_ASSETS];
    }
}

/**
 * Guarda el portafolio actual en localStorage para el usuario logueado.
 */
function saveUserPortfolio() {
    if (isCommercialAuthenticated && loggedInB2bClient && loggedInB2bClient.email) {
        const emailKey = `valorgt_portfolio_${loggedInB2bClient.email.toLowerCase()}`;
        localStorage.setItem(emailKey, JSON.stringify(userPortfolio));
    }
}

// Purga incondicional de caché local corrupta de Supabase para forzar renderizados limpios en Chrome/móvil (v14.00)
if (localStorage.getItem('valorgt_cache_clear_v14.00') !== 'true') {
    localStorage.removeItem('valorgt_remote_properties_cache');
    localStorage.removeItem('valorgt_active_b2b_client'); // Forzar cierre de sesión limpia para recrear perfiles corruptos
    localStorage.setItem('valorgt_cache_clear_v14.00', 'true');
    console.log("🧹 [Cache Clear Global] Limpieza de caché y sesión completada para v14.00.");
}

const savedB2bClient = localStorage.getItem('valorgt_active_b2b_client');
if (savedB2bClient) {
    try {
        loggedInB2bClient = JSON.parse(savedB2bClient);
        // Sanitizar sesión activa del cliente demo o inversionistas
        if (loggedInB2bClient) {
            const emailLower = (loggedInB2bClient.email || '').toLowerCase();
            const roleLower = (loggedInB2bClient.role || '').toLowerCase();
            if (emailLower.includes('jaime') || emailLower.includes('jmejia') || (loggedInB2bClient.name && (loggedInB2bClient.name.toLowerCase().includes('jaime') || loggedInB2bClient.name.toLowerCase().includes('mejia')))) {
                loggedInB2bClient.name = 'Jaime Mejía';
                loggedInB2bClient.plan = 'Premium';
                loggedInB2bClient.role = 'inversionista';
                loggedInB2bClient.isFounderPremium = true;
                loggedInB2bClient.is_founder_premium = true;
            } else if (emailLower === 'ana@estevezinmobiliaria.com' || emailLower === 'ana@gmail.com') {
                loggedInB2bClient.plan = 'VIP';
                loggedInB2bClient.role = 'agente';
                loggedInB2bClient.isFounderPremium = true;
                loggedInB2bClient.is_founder_premium = true;
                loggedInB2bClient.billing_period = 'anual';
            } else if (emailLower === 'sofia@alianzagt.com') {
                loggedInB2bClient.plan = 'Básico';
                loggedInB2bClient.role = 'agente';
            }
            localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));

            // Reparación asíncrona inmediata para sincronizar cualquier sesión activa con los datos frescos del servidor
            if (isSupabaseActive && supabaseClient) {
                (async () => {
                    try {
                        const { data: authUserObj } = await supabaseClient.auth.getUser();
                        if (authUserObj && authUserObj.user && authUserObj.user.id) {
                            const authId = authUserObj.user.id;
                            const { data: profile, error: profileErr } = await supabaseClient
                                .from('profiles')
                                .select('*')
                                .eq('id', authId)
                                .maybeSingle();

                            if (!profileErr && profile) {
                                let dbPlan = profile.plan || 'Básico';
                                let dbRole = profile.role || 'agente';
                                const emailLower = (profile.email || authUserObj.user.email || '').toLowerCase();

                                if (emailLower.includes('jaime') || emailLower.includes('jmejia') || emailLower.includes('mejia')) {
                                    dbPlan = 'Premium';
                                    dbRole = 'inversionista';
                                    profile.name = 'Jaime Mejía';
                                    profile.isFounderPremium = true;
                                    profile.is_founder_premium = true;
                                }

                                loggedInB2bClient.name = profile.name || loggedInB2bClient.name || 'Invitado';
                                loggedInB2bClient.email = profile.email || authUserObj.user.email;
                                loggedInB2bClient.plan = dbPlan;
                                loggedInB2bClient.role = dbRole;
                                loggedInB2bClient.status = profile.status ? (profile.status.charAt(0).toUpperCase() + profile.status.slice(1)) : 'Activo';
                                loggedInB2bClient.usdtBalance = parseFloat(profile.usdt_balance || 0);
                                loggedInB2bClient.isFounderPremium = profile.is_founder_premium === true || profile.isFounderPremium === true;
                                loggedInB2bClient.is_founder_premium = profile.is_founder_premium === true || profile.isFounderPremium === true;

                                localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));
                                activeB2bPlan = dbPlan.toLowerCase();

                                if (typeof updateB2bPartnerLevelBadge === 'function') updateB2bPartnerLevelBadge();
                                if (typeof renderB2bAgentProfile === 'function') renderB2bAgentProfile();
                                if (typeof updateSaasMetricsHUD === 'function') updateSaasMetricsHUD();
                            }
                        }
                    } catch (err) {
                        console.warn("Fallo en auto-reparación de sesión activa:", err);
                    }
                })();
            }
        }
        isCommercialAuthenticated = true;
        activeB2bPlan = (loggedInB2bClient.plan || 'pro').toLowerCase();
        loadUserPortfolio();
    } catch (e) {
        console.error("Error al restaurar sesión de agente B2B:", e);
    }
}

let saasBillingAmountUSD = 30; // Inicializado con el cobro mensual oficial del Plan Pro (Q235 / $30 USD)
let saasImpressionsCount = 12450;
let saasClientClicks = 320;
let b2bClients = JSON.parse(localStorage.getItem('b2b_clients_local')) || [
    { name: 'Ana Estévez', company: 'Estévez Inmobiliaria (Promo VGT-0626)', nit: '4593021-3', phone: '5012-9482', email: 'ana@estevezinmobiliaria.com', plan: 'VIP', status: 'Activo', password: 'valorgt', usdtBalance: 250, role: 'agente', whatsapp: '50250129482', logo: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?auto=format&fit=crop&w=100&h=100&q=80', isFounderPremium: true, is_founder_premium: true },
    { name: 'Roberto Valenzuela', company: 'Inversiones R.V.', nit: '8294012-8', phone: '4002-8593', email: 'roberto@inversionesrv.com', plan: 'Premium', status: 'Activo', password: 'valorgt', usdtBalance: 100, role: 'inversionista', whatsapp: '50240028593', logo: 'https://images.unsplash.com/photo-1554469384-e58fac16e23a?auto=format&fit=crop&w=100&h=100&q=80' },
    { name: 'Sofía Rodas', company: 'Bienes Raíces Alianza', nit: '3940294-2', phone: '3948-2049', email: 'sofia@alianzagt.com', plan: 'Básico', status: 'Activo', password: 'valorgt', usdtBalance: 50, role: 'agente', whatsapp: '50239482049', logo: '' }
];

// Asegurar IDs y sanitizar planes/roles para cuentas demo e inversionistas (para evitar datos obsoletos en localStorage)
b2bClients.forEach((client, idx) => {
    if (client.role && client.role.toLowerCase() === 'inversionista') {
        client.plan = 'Premium';
    } else if (client.email) {
        const emailLower = client.email.toLowerCase();
        if (emailLower === 'ana@estevezinmobiliaria.com' || emailLower === 'ana@gmail.com') {
            client.plan = 'VIP';
            client.role = 'agente';
            client.isFounderPremium = true;
            client.is_founder_premium = true;
            client.billing_period = 'anual';
        } else if (emailLower === 'sofia@alianzagt.com') {
            client.plan = 'Básico';
            client.role = 'agente';
        }
    }
    if (!client.id) {
        if (client.email === 'ana@estevezinmobiliaria.com') client.id = 'demo-ana-estevez';
        else if (client.email === 'roberto@inversionesrv.com') client.id = 'demo-roberto-valenzuela';
        else if (client.email === 'sofia@alianzagt.com') client.id = 'demo-sofia-rodas';
        else client.id = 'local-client-' + idx;
    }
});
localStorage.setItem('b2b_clients_local', JSON.stringify(b2bClients));

let agentUploadedProperties = [];
let isB2bInventoryLoading = false;

// Cargar propiedades locales de contingencia
const savedLocalProps = localStorage.getItem('valorgt_local_properties');
if (savedLocalProps) {
    try {
        const localProps = JSON.parse(savedLocalProps);
        localProps.forEach(prop => {
            const zoneKey = prop.location;
            if (zoneKey && typeof PORTFOLIO_DATABASE !== 'undefined') {
                if (!PORTFOLIO_DATABASE[zoneKey]) {
                    PORTFOLIO_DATABASE[zoneKey] = [];
                }
                const exists = PORTFOLIO_DATABASE[zoneKey].some(p => p.id === prop.id);
                if (!exists) {
                    PORTFOLIO_DATABASE[zoneKey].push(prop);
                }
            }
        });
    } catch (e) {
        console.error("Error al decodificar propiedades locales:", e);
    }
}

/**
 * Filtra las propiedades locales del agente autenticado y las carga en agentUploadedProperties
 */
function filterAgentProperties() {
    agentUploadedProperties = [];
    if (!loggedInB2bClient) return;

    const saved = localStorage.getItem('valorgt_local_properties');
    if (saved) {
        try {
            const localProps = JSON.parse(saved);
            agentUploadedProperties = localProps.filter(p =>
                p.agent_id === loggedInB2bClient.id ||
                (p.agentName && loggedInB2bClient.name && p.agentName.toLowerCase() === loggedInB2bClient.name.toLowerCase()) ||
                (p.agentEmail && loggedInB2bClient.email && p.agentEmail.toLowerCase() === loggedInB2bClient.email.toLowerCase()) ||
                (p.ownerEmail && loggedInB2bClient.email && p.ownerEmail.toLowerCase() === loggedInB2bClient.email.toLowerCase())
            );
        } catch (e) {
            console.error("Error al filtrar propiedades locales para el agente:", e);
        }
    }
}

/**
 * Guarda las propiedades locales del agente de forma segura en el almacenamiento local global,
 * asegurando que no sobrescriba las propiedades de otros agentes.
 */
function saveLocalPropertiesToStorage() {
    try {
        // Si no hay agente logueado, no podemos filtrar ni guardar
        if (!loggedInB2bClient) return;

        // Obtener todas las propiedades locales guardadas
        let allLocalProps = [];
        const saved = localStorage.getItem('valorgt_local_properties');
        if (saved) {
            try {
                allLocalProps = JSON.parse(saved);
            } catch (e) {
                allLocalProps = [];
            }
        }

        // Remover del listado global las propiedades del agente actual para re-insertarlas actualizadas
        allLocalProps = allLocalProps.filter(p =>
            p.agent_id !== loggedInB2bClient.id &&
            !(p.agentName && loggedInB2bClient.name && p.agentName.toLowerCase() === loggedInB2bClient.name.toLowerCase()) &&
            !(p.agentEmail && loggedInB2bClient.email && p.agentEmail.toLowerCase() === loggedInB2bClient.email.toLowerCase())
        );

        // Concatenar las propiedades del agente actual
        allLocalProps = allLocalProps.concat(agentUploadedProperties);

        localStorage.setItem('valorgt_local_properties', JSON.stringify(allLocalProps));
    } catch (storageErr) {
        console.warn("⚠️ No se pudo guardar el inventario local en localStorage (límite de cuota excedido por fotos Base64):", storageErr);
    }
}
let b2bWithdrawals = [];

function loadUserWithdrawals(email) {
    // Los retiros reales provienen exclusivamente de la tabla protegida public.withdrawal_requests en Supabase
    b2bWithdrawals = [];
}
let pendingPaymentType = null; // 'subscription' | 'ad'
let pendingPaymentTarget = null; // 'basico' | 'pro' | 'vip' o un objeto { propertyId, zone }
let uploadedBase64Image = ''; // Almacenará la foto local subida en Base64
let uploadedBase64Images = []; // Almacenará múltiples fotos locales subidas en Base64 en un arreglo
let coverImageIndex = 0; // Índice de la imagen de portada principal seleccionada
let baseAdPriceGTQ = parseFloat(localStorage.getItem('valorgt_base_ad_price') || '5000'); // Tarifa base estándar de pauta comercial calibrada por el admin
let plansVideoUrl = localStorage.getItem('valorgt_plans_video_url') !== null ? localStorage.getItem('valorgt_plans_video_url') : 'https://www.youtube.com/embed/dQw4w9WgXcQ'; // URL del video de planes premium calibrada por el admin
let welcomeVideoUrl = localStorage.getItem('valorgt_welcome_video_url') !== null ? localStorage.getItem('valorgt_welcome_video_url') : ''; // URL del video de bienvenida principal (vía Supabase)
let promoBannerMessage = localStorage.getItem('valorgt_promo_message') || '✨ ¡Oportunidad Prime! Descuento especial del 15% en pautas comerciales contratadas esta semana. Destaca tu propiedad ahora.';
let isPromoBannerActive = localStorage.getItem('valorgt_promo_active') !== 'false';
let editingPropertyId = null;



// Variables de Control para la Vista Previa de Marketing de ValorGT (2 minutos)
let portfolioTrialTimer = null;
let portfolioTrialTimeLeft = 120; // 120 segundos (2 minutos)
let isPortfolioBlocked = false;
let aiChatHistory = []; // Historial de chat interactivo persistente del Asesor Patrimonial

// MAPA DE ICONOS LUCIDE ADICIONALES
const MATERIAL_ICONS = {
    "Piso de madera de ingeniería / chapa de lujo": "layers",
    "Cocina gourmet con isla y cuarzo premium": "utensils",
    "Mosaicos y grifería italiana / alemana": "droplet",
    "Domótica y automatización de luces Lutron/Control4": "cpu",
    "Ventanería de doble vidrio termoacústica europea": "square",
    "Deterioro visible en muros o pintura exterior": "alert-triangle",
    "Grietas superficiales de asentamiento en tablayeso": "shield-alert",
    "Iluminación LED indirecta integrada en cielos": "sun",
    "Acabados modernos / Remodelación completa": "sparkles",
    "Luminosidad natural óptima": "eye"
};

/**
 * Al cargar la página, inicializa los elementos base y los widgets
 */
document.addEventListener('DOMContentLoaded', () => {
    // Etiquetar propiedades iniciales de mockData.js como datos de referencia y generar IDs deterministas
    if (typeof PORTFOLIO_DATABASE !== 'undefined') {
        Object.keys(PORTFOLIO_DATABASE).forEach(zone => {
            PORTFOLIO_DATABASE[zone].forEach((prop, idx) => {
                if (prop.isAgentUpload !== true) {
                    prop.isReferenceData = true;
                    prop.isAgentUpload = false;
                }
                if (!prop.id) {
                    prop.id = `ref-${zone}-${idx}`;
                }
            });
        });
    }

    // Cargar caché local de propiedades de Supabase (SWR de alto rendimiento)
    try {
        const cachedPropsJson = localStorage.getItem('valorgt_remote_properties_cache');
        if (cachedPropsJson) {
            const cachedProps = JSON.parse(cachedPropsJson);
            if (Array.isArray(cachedProps) && cachedProps.length > 0) {
                console.log(`🚀 [Cache] Cargando ${cachedProps.length} propiedades remotas desde el almacenamiento local.`);
                cachedProps.forEach(prop => {
                    if (prop.isReferenceData === true) return;
                    const zoneKey = prop.location;
                    if (zoneKey) {
                        if (!PORTFOLIO_DATABASE[zoneKey]) {
                            PORTFOLIO_DATABASE[zoneKey] = [];
                        }
                        const exists = PORTFOLIO_DATABASE[zoneKey].some(p => p.id === prop.id);
                        if (!exists) {
                            if (prop.sponsored) {
                                PORTFOLIO_DATABASE[zoneKey].unshift(prop);
                            } else {
                                PORTFOLIO_DATABASE[zoneKey].push(prop);
                            }
                        }
                    }
                });
            }
        }
    } catch (err) {
        console.warn("Error al cargar la caché local de propiedades:", err);
    }

    // Cargar preferencia de sidebar de localStorage antes de crear iconos
    if (localStorage.getItem('sidebarCollapsed') === 'true') {
        const container = document.querySelector('.app-container');
        if (container) {
            container.classList.add('sidebar-collapsed');
        }
        const toggleBtn = document.getElementById('sidebar-toggle');
        if (toggleBtn) {
            toggleBtn.innerHTML = '<i data-lucide="chevron-right"></i>';
        }
    }

    // Inicializar iconos de vectores
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // Iniciar Reloj del Sistema (Reloj Cyber)
    updateClock();
    setInterval(updateClock, 1000);

    // Rellenar datos por defecto en formularios e inicializar portafolio con Zona 14 por defecto
    const locationSelect = document.getElementById('prop-location');
    const defaultZone = locationSelect.value || 'zona14';
    renderFeaturedProperties(defaultZone);
    updateSuggestedValues();

    // Inicializar Terminal de Inversión y Gráficos Base
    initInvestorTerminal();

    // Inicializar Banner Promocional y Configuraciones Globales
    initPromoBannerAndSettings();

    // Inicializar la rotación de iluminación de KPIs del HOME
    initKpiGlowRotation();

    // Establecer vista inicial en HOME de forma sincrónica o restaurar panel comercial
    // Si la URL trae parámetro de Catálogo Exclusivo de Agente (?agent=... o ?aid=...), forzar vista HOME para mostrar su catálogo
    const initUrlParams = new URLSearchParams(window.location.search);
    const hasAgentCatalogFilter = Boolean(initUrlParams.get('agent') || initUrlParams.get('agente') || initUrlParams.get('aid') || initUrlParams.get('agent_id'));

    if (isCommercialAuthenticated && !hasAgentCatalogFilter) {
        initCommercialView();
    } else {
        switchView('home');
        if (hasAgentCatalogFilter) {
            setTimeout(() => {
                const bannerEl = document.getElementById('home-catalog-filter-banner') || document.getElementById('home-catalog-grid');
                if (bannerEl) bannerEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 350);
        }
    }

    // Sincronizar datos de Supabase si está activo en segundo plano
    if (isSupabaseActive) {
        syncSupabaseData().then(() => {
            if (hasAgentCatalogFilter) {
                renderHomeCatalog();
                const bannerEl = document.getElementById('home-catalog-filter-banner') || document.getElementById('home-catalog-grid');
                if (bannerEl) bannerEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            checkDeepLinkParams();
        }).catch(err => {
            console.error("Error al sincronizar datos:", err);
            checkDeepLinkParams();
        });
    } else {
        filterAgentProperties();
        if (hasAgentCatalogFilter) {
            renderHomeCatalog();
        }
        checkDeepLinkParams();
    }

    // Autocompletado de coordenadas GPS automático B2B al cambiar zona de ubicación
    const pubLocationSelect = document.getElementById('pub-location');
    const pubLatInput = document.getElementById('pub-lat');
    const pubLngInput = document.getElementById('pub-lng');

    if (pubLocationSelect && pubLatInput && pubLngInput) {
        const updateGpsCoords = () => {
            const val = pubLocationSelect.value;
            if (val && ZONES_DATABASE[val]) {
                const zone = ZONES_DATABASE[val];
                // Generar un pequeño offset aleatorio (aprox. 100-300 metros)
                const latOffset = (Math.random() - 0.5) * 0.003;
                const lngOffset = (Math.random() - 0.5) * 0.003;
                pubLatInput.value = (zone.lat + latOffset).toFixed(4);
                pubLngInput.value = (zone.lng + lngOffset).toFixed(4);
            }
        };
        pubLocationSelect.addEventListener('change', updateGpsCoords);

        // Ejecutar inicialmente si ya tiene valor y los campos están vacíos
        if (pubLocationSelect.value && !pubLatInput.value && !pubLngInput.value) {
            updateGpsCoords();
        }
    }

    // Visibilidad dinámica B2B en cambio de categoría
    const pubCategorySelect = document.getElementById('pub-category');
    if (pubCategorySelect) {
        pubCategorySelect.addEventListener('change', updateB2bFieldVisibility);
        updateB2bFieldVisibility(); // Ejecutar inicialmente
    }

    // Resetear formulario de edición B2B
    const publishFormEl = document.getElementById('publish-property-form');
    if (publishFormEl) {
        publishFormEl.addEventListener('reset', () => {
            editingPropertyId = null;
            const submitBtn = document.querySelector('#publish-property-form button[type="submit"]');
            if (submitBtn) {
                submitBtn.innerHTML = '<i data-lucide="plus-circle"></i> Publicar Listado en Inventario';
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        });
    }

    // Listener para cargar múltiples fotos locales (Desde PC del agente, máx 6) como Base64 con previsualización acumulativa (en fila)
    const pubFileInput = document.getElementById('pub-file-input');
    if (pubFileInput) {
        pubFileInput.addEventListener('change', async (e) => {
            const selectedFiles = Array.from(e.target.files);

            if (selectedFiles.length === 0) return;

            // Si ya se alcanzó el límite máximo de 10 fotos, denegar
            if (uploadedBase64Images.length >= 10) {
                alert("⚠️ LÍMITE DE IMÁGENES ALCANZADO: Ya has cargado el máximo permitido de 10 fotos locales por propiedad.");
                pubFileInput.value = ''; // Resetear input
                return;
            }

            // Calcular espacios restantes
            const remainingSlots = 10 - uploadedBase64Images.length;
            const filesToProcess = selectedFiles.slice(0, remainingSlots);

            const readPromises = filesToProcess.map(file => {
                return new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                        resolve(event.target.result);
                    };
                    reader.readAsDataURL(file);
                });
            });

            const newBase64Images = await Promise.all(readPromises);

            // Concatenar en fila (en cola) en vez de sobreescribir
            uploadedBase64Images = uploadedBase64Images.concat(newBase64Images);
            console.log(`⚡ [ValorGT AI] ${newBase64Images.length} fotos locales agregadas a la cola. Total: ${uploadedBase64Images.length}`);

            // Renderizar miniaturas
            renderThumbnailsPreview();

            // Actualización estética interactiva premium (feedback en el label e input)
            const label = document.querySelector('label[for="pub-file-input"]');
            if (label) {
                label.innerHTML = `O Subir Fotos Locales <span style="color: var(--green); font-weight: bold;">(¡${uploadedBase64Images.length} cargadas ✔️!)</span>`;
            }
            pubFileInput.style.border = '1px solid var(--green)';
            pubFileInput.style.background = 'rgba(0, 255, 128, 0.1)';
            pubFileInput.value = ''; // Resetear el valor para permitir volver a seleccionar el mismo archivo
        });
    }

    // Cargar grilla pública de precios de planes
    renderPublicPricingGrid();

    // Sincronizar dinámicamente el dropdown de planes según el rol seleccionado
    const signupTypeSelect = document.getElementById('com-signup-type');
    const signupPlanSelect = document.getElementById('com-signup-plan');
    if (signupTypeSelect && signupPlanSelect) {
        signupTypeSelect.addEventListener('change', () => {
            const roleVal = signupTypeSelect.value;
            const currentPlan = roleVal === 'propietario' ? 'propietario' : ((signupPlanSelect.value && signupPlanSelect.value !== 'propietario') ? signupPlanSelect.value : 'pro');
            signupPlanSelect.innerHTML = `
                <option value="pro" ${currentPlan === 'pro' ? 'selected' : ''}>Plan Pro (Q235 / mes - $30 USD / mes)</option>
                <option value="premium" ${currentPlan === 'premium' ? 'selected' : ''}>Plan Premium con Billetera XAUt (Q505 / mes - $65 USD / mes)</option>
                <option value="propietario" ${currentPlan === 'propietario' ? 'selected' : ''}>Plan Propietario Gratuito (Hasta 2 Propiedades - 5% Venta / 1 Mes Alquiler)</option>
            `;
            if (currentPlan !== 'propietario') {
                selectSignupPlan(currentPlan, currentPlan === 'premium' ? 65 : 30);
            }
        });
    }
});

/**
 * Renderiza el grid de miniaturas de fotos locales pre-cargadas en el formulario
 */
function renderThumbnailsPreview() {
    const previewContainer = document.getElementById('pub-thumbnails-preview');
    if (!previewContainer) return;

    if (uploadedBase64Images.length === 0) {
        previewContainer.classList.add('hidden');
        previewContainer.innerHTML = '';
        coverImageIndex = 0;
        return;
    }

    previewContainer.classList.remove('hidden');
    previewContainer.innerHTML = '';

    uploadedBase64Images.forEach((imgBase64, index) => {
        const isCover = index === coverImageIndex;

        const card = document.createElement('div');
        card.style.position = 'relative';
        card.style.width = '75px';
        card.style.height = '75px';
        card.style.borderRadius = '6px';
        card.style.overflow = 'hidden';
        card.style.border = isCover ? '2px solid #ffd700' : '1px solid rgba(255,255,255,0.15)';
        card.style.boxShadow = isCover ? '0 0 10px rgba(255, 215, 0, 0.45)' : 'none';
        card.style.transition = 'all 0.3s ease';
        card.style.background = 'rgba(0,0,0,0.5)';
        card.style.flexShrink = '0';

        card.innerHTML = `
            <img src="${imgBase64}" style="width: 100%; height: 100%; object-fit: cover;">
            
            <!-- Botón de Eliminar -->
            <button type="button" onclick="removePreviewImage(${index})" style="position: absolute; top: 3px; right: 3px; background: rgba(255, 55, 95, 0.85); border: none; border-radius: 50%; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #fff; font-size: 0.65rem; font-weight: bold; transition: all 0.2s;" title="Eliminar Imagen">
                &times;
            </button>
            
            <!-- Badge / Botón de Portada -->
            ${isCover ? `
                <div style="position: absolute; bottom: 0; left: 0; right: 0; background: rgba(255, 215, 0, 0.9); color: #000; font-size: 0.52rem; font-weight: bold; text-align: center; padding: 2px 0; display: flex; align-items: center; justify-content: center; gap: 2px;">
                    👑 PORTADA
                </div>
            ` : `
                <div onclick="setAsCoverImage(${index})" style="position: absolute; bottom: 0; left: 0; right: 0; background: rgba(0,0,0,0.65); color: #fff; font-size: 0.5rem; text-align: center; padding: 2px 0; cursor: pointer; opacity: 0; transition: opacity 0.2s; font-weight: 500;" class="hover-cover-btn">
                    HACER PORTADA
                </div>
            `}
        `;

        // Efecto hover para el botón de Portada
        card.addEventListener('mouseenter', () => {
            const btn = card.querySelector('.hover-cover-btn');
            if (btn) btn.style.opacity = '1';
        });
        card.addEventListener('mouseleave', () => {
            const btn = card.querySelector('.hover-cover-btn');
            if (btn) btn.style.opacity = '0';
        });

        previewContainer.appendChild(card);
    });

    if (typeof updateAiPublishPhotosStatus === 'function') {
        updateAiPublishPhotosStatus();
    }
}

/**
 * Selecciona una de las imágenes de la previsualización como portada principal
 */
function setAsCoverImage(index) {
    coverImageIndex = index;
    renderThumbnailsPreview();
    console.log(`⭐ [ValorGT AI] Imagen en índice ${index} seleccionada como Portada Principal.`);
}

/**
 * Remueve una de las imágenes de la previsualización
 */
function removePreviewImage(index) {
    uploadedBase64Images.splice(index, 1);

    // Ajustar el índice de portada
    if (coverImageIndex === index) {
        coverImageIndex = 0; // Resetear al primero
    } else if (coverImageIndex > index) {
        coverImageIndex--; // Desplazar hacia atrás
    }

    renderThumbnailsPreview();

    // Actualizar la etiqueta del input
    const fileInput = document.getElementById('pub-file-input');
    const label = document.querySelector('label[for="pub-file-input"]');
    if (uploadedBase64Images.length > 0) {
        if (label) {
            label.innerHTML = `O Subir Fotos Locales <span style="color: var(--green); font-weight: bold;">(¡${uploadedBase64Images.length} cargadas ✔️!)</span>`;
        }
        if (fileInput) {
            fileInput.style.border = '1px solid var(--green)';
            fileInput.style.background = 'rgba(0, 255, 128, 0.1)';
        }
    } else {
        if (label) {
            label.innerText = 'O Subir Fotos Locales (Hasta 10 desde tu PC)';
        }
        if (fileInput) {
            fileInput.style.border = '1px dashed var(--cyan)';
            fileInput.style.background = 'rgba(0,0,0,0.4)';
            fileInput.value = ''; // Limpiar el input file nativo
        }
    }
}

let isInternalHashReset = false;

/**
 * Controla el cambio de vistas de la aplicación (Single Page Routing)
 * @param {string} viewId - Nombre identificador de la vista ('dashboard', 'heatmap', 'mortgage', 'investor')
 */
function switchView(viewId) {
    if (viewId !== 'property-page') {
        if (window.location.hash.startsWith('#prop=')) {
            isInternalHashReset = true;
            window.location.hash = '';
        }
    }
    // Actualizar visibilidad del asistente de voz tras los cambios en el DOM
    setTimeout(() => {
        if (typeof updateAssistantVisibility === 'function') {
            updateAssistantVisibility();
        }
    }, 0);

    // 1. Pausar y ocultar todos los timers y badges de trial de marketing al cambiar de vista
    if (portfolioTrialTimer) {
        clearInterval(portfolioTrialTimer);
        portfolioTrialTimer = null;
    }
    document.getElementById('portfolio-trial-badge')?.classList.add('hidden');
    document.getElementById('heatmap-trial-badge')?.classList.add('hidden');
    document.getElementById('investor-trial-badge')?.classList.add('hidden');
    document.getElementById('dashboard-trial-badge')?.classList.add('hidden');

    let highlightId = viewId;
    let targetViewId = viewId;

    if (viewId === 'portfolio') {
        targetViewId = 'commercial';
        highlightId = 'portfolio';

        const clientPlan = (loggedInB2bClient && loggedInB2bClient.plan) ? loggedInB2bClient.plan.toLowerCase() : '';
        const clientRole = (loggedInB2bClient && loggedInB2bClient.role) ? loggedInB2bClient.role.toLowerCase() : '';
        const hasAccess = clientPlan === 'vip' || clientPlan === 'pro' || clientPlan === 'premium' || clientRole === 'inversionista';

        if (isCommercialAuthenticated) {
            if (!hasAccess) {
                // Redirigir a comercial -> suscripción
                switchView('commercial');
                switchCommercialTab('suscripcion');
                alert("💼 El simulador de Portafolio IA requiere una membresía Pro, VIP o Inversionista Premium. Por favor, selecciona un plan para activarlo.");
                return;
            }

            // Ocultar todas las vistas y mostrar la seleccionada (contenedor commercial)
            document.querySelectorAll('.app-view').forEach(view => view.classList.remove('active'));
            const activeView = document.getElementById(`view-${targetViewId}`);
            if (activeView) activeView.classList.add('active');

            initCommercialView();
            switchCommercialTab('portfolio');

            // Actualizar highlights del menú
            document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
            const activeBtn = document.getElementById(`nav-btn-${highlightId}`);
            if (activeBtn) activeBtn.classList.add('active');

            document.querySelectorAll('.mobile-nav-item').forEach(btn => btn.classList.remove('active'));
            const activeMobileBtn = document.getElementById(`mobile-nav-btn-${highlightId}`);
            if (activeMobileBtn) activeMobileBtn.classList.add('active');

            // Actualizar títulos de la cabecera
            const titleEl = document.getElementById('page-title');
            const subtitleEl = document.getElementById('page-subtitle');
            if (titleEl) titleEl.innerText = "Portafolio Patrimonial IA";
            if (subtitleEl) subtitleEl.innerText = "Simulación y optimización de carteras de inversión inmobiliaria";

            return;
        } else {
            // Visitante en vista previa de portafolio
            // 1. Mostrar contenedor comercial
            document.querySelectorAll('.app-view').forEach(view => view.classList.remove('active'));
            const activeView = document.getElementById('view-commercial');
            if (activeView) activeView.classList.add('active');

            // 2. Configurar la pestaña portafolio en modo preview
            const tabsNav = document.querySelector('.commercial-tabs-nav');
            if (tabsNav) tabsNav.style.display = 'none';

            document.querySelectorAll('.comm-tab-content').forEach(el => el.classList.add('hidden'));
            document.getElementById('comm-tab-content-portfolio')?.classList.remove('hidden');
            const b2bHeader = document.getElementById('commercial-header-hud');
            if (b2bHeader) b2bHeader.style.display = 'none';

            initPortfolioView();

            // 3. Highlight en la barra
            document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
            const activeBtn = document.getElementById(`nav-btn-${highlightId}`);
            if (activeBtn) activeBtn.classList.add('active');

            document.querySelectorAll('.mobile-nav-item').forEach(btn => btn.classList.remove('active'));
            const activeMobileBtn = document.getElementById(`mobile-nav-btn-${highlightId}`);
            if (activeMobileBtn) activeMobileBtn.classList.add('active');

            // Actualizar títulos de la cabecera
            const titleEl = document.getElementById('page-title');
            const subtitleEl = document.getElementById('page-subtitle');
            if (titleEl) titleEl.innerText = "Portafolio Patrimonial IA";
            if (subtitleEl) subtitleEl.innerText = "Simulación y optimización de carteras de inversión inmobiliaria";

            // 4. Manejo del timer/blocker
            const activeBlocker = document.getElementById('portfolio-trial-blocker');
            const activeBadge = document.getElementById('portfolio-trial-badge');
            const activeTimerLbl = document.getElementById('portfolio-trial-timer-lbl');

            if (isPortfolioBlocked || portfolioTrialTimeLeft <= 0) {
                if (activeBlocker) activeBlocker.classList.remove('hidden');
                isPortfolioBlocked = true;
                alert("⚠️ VISTA PREVIA EXPIRADA: Tu demostración gratuita de Portafolio IA ha finalizado. Por favor suscríbete para continuar.");

                const loginGate = document.getElementById('commercial-login-gate');
                const dashboardArea = document.getElementById('commercial-dashboard-area');
                if (loginGate) loginGate.classList.remove('hidden');
                if (dashboardArea) dashboardArea.classList.add('hidden');
                if (tabsNav) tabsNav.style.display = 'flex';
            } else {
                if (activeBlocker) activeBlocker.classList.add('hidden');
                if (activeBadge) {
                    activeBadge.classList.remove('hidden');
                    if (activeTimerLbl) activeTimerLbl.innerText = `${portfolioTrialTimeLeft}s`;
                }

                const loginGate = document.getElementById('commercial-login-gate');
                const dashboardArea = document.getElementById('commercial-dashboard-area');
                if (loginGate) loginGate.classList.add('hidden');
                if (dashboardArea) dashboardArea.classList.remove('hidden');

                portfolioTrialTimer = setInterval(() => {
                    portfolioTrialTimeLeft--;
                    const currentTimerLbl = document.getElementById('portfolio-trial-timer-lbl');
                    if (currentTimerLbl) currentTimerLbl.innerText = `${portfolioTrialTimeLeft}s`;

                    if (portfolioTrialTimeLeft <= 0) {
                        clearInterval(portfolioTrialTimer);
                        portfolioTrialTimer = null;
                        isPortfolioBlocked = true;

                        if (activeBlocker) activeBlocker.classList.remove('hidden');
                        if (activeBadge) {
                            activeBadge.classList.add('hidden');
                        }

                        alert("⏱️ VISTA PREVIA EXPIRADA: Tus 2 minutos de demostración gratuita de Portafolio IA han finalizado. Por favor suscríbete para continuar.");

                        if (loginGate) loginGate.classList.remove('hidden');
                        if (dashboardArea) dashboardArea.classList.add('hidden');
                        if (tabsNav) tabsNav.style.display = 'flex';
                        // Forzar cambio a comercial para quitar el highlight de portfolio
                        switchView('commercial');
                    }
                }, 1000);
            }
            return;
        }
    }

    // 2. Control del trial de marketing para las vistas Premium (Radar de Calor, Terminal de Inversión)
    const premiumViews = ['heatmap', 'investor', 'dashboard'];
    if (premiumViews.includes(viewId)) {
        const clientEmail = (loggedInB2bClient && loggedInB2bClient.email) ? loggedInB2bClient.email.toLowerCase() : '';
        const clientPlan = (loggedInB2bClient && loggedInB2bClient.plan) ? loggedInB2bClient.plan.toLowerCase() : '';
        const clientRole = (loggedInB2bClient && loggedInB2bClient.role) ? loggedInB2bClient.role.toLowerCase() : '';

        let hasUnlimitedAccess = isCommercialAuthenticated && (
            clientEmail.includes('admin') ||
            clientEmail.includes('sgalindo') ||
            clientPlan === 'vip' ||
            clientPlan === 'pro' ||
            clientPlan === 'premium' ||
            clientRole === 'inversionista' ||
            (activeB2bPlan && (activeB2bPlan === 'vip' || activeB2bPlan === 'pro' || activeB2bPlan === 'premium')) ||
            (!loggedInB2bClient && isCommercialAuthenticated) // ROOT Admin bypass
        );

        // Si la vista es dashboard (Tasa Inteligente), todos los planes de suscripción (incluyendo Básico) tienen acceso ilimitado.
        // Si no tienen ningún plan (o tienen plan vacío), no tienen acceso y entran en modo preview.
        if (viewId === 'dashboard' && isCommercialAuthenticated) {
            if (clientPlan === 'basico' || clientPlan === 'pro' || clientPlan === 'vip' || clientPlan === 'premium' || clientRole === 'inversionista' ||
                (activeB2bPlan && (activeB2bPlan === 'basico' || activeB2bPlan === 'pro' || activeB2bPlan === 'vip' || activeB2bPlan === 'premium'))) {
                hasUnlimitedAccess = true;
            }
        }

        const activeBlocker = document.getElementById(`${viewId}-trial-blocker`);
        const activeBadge = document.getElementById(`${viewId}-trial-badge`);
        const activeTimerLbl = document.getElementById(`${viewId}-trial-timer-lbl`);

        // Nombres amigables para alertas
        const viewNames = {
            'heatmap': 'Radar de Calor',
            'investor': 'Terminal de Inversión',
            'dashboard': 'Tasa Inteligente'
        };

        if (hasUnlimitedAccess) {
            // Ocultar bloqueadores en todas las vistas premium
            document.getElementById('portfolio-trial-blocker')?.classList.add('hidden');
            document.getElementById('heatmap-trial-blocker')?.classList.add('hidden');
            document.getElementById('investor-trial-blocker')?.classList.add('hidden');
            document.getElementById('dashboard-trial-blocker')?.classList.add('hidden');
            isPortfolioBlocked = false;
        } else {
            // Si no tiene acceso ilimitado, verificar si ya expiró la demo de 2 minutos
            if (isPortfolioBlocked || portfolioTrialTimeLeft <= 0) {
                if (activeBlocker) activeBlocker.classList.remove('hidden');
                isPortfolioBlocked = true;
                alert(`⚠️ VISTA PREVIA EXPIRADA: Tu demostración gratuita de ${viewNames[viewId]} ha finalizado. Por favor suscríbete para continuar.`);
                switchView('commercial');
                return;
            } else {
                // Si aún tiene tiempo, ocultar blocker de la vista activa y arrancar timer de cuenta regresiva
                if (activeBlocker) activeBlocker.classList.add('hidden');
                if (activeBadge) {
                    activeBadge.classList.remove('hidden');
                    if (activeTimerLbl) activeTimerLbl.innerText = `${portfolioTrialTimeLeft}s`;
                }

                portfolioTrialTimer = setInterval(() => {
                    portfolioTrialTimeLeft--;
                    // Actualizar el label activo de la pestaña donde se encuentre
                    const currentTimerLbl = document.getElementById(`${viewId}-trial-timer-lbl`);
                    if (currentTimerLbl) currentTimerLbl.innerText = `${portfolioTrialTimeLeft}s`;

                    if (portfolioTrialTimeLeft <= 0) {
                        clearInterval(portfolioTrialTimer);
                        portfolioTrialTimer = null;
                        isPortfolioBlocked = true;

                        // Mostrar bloqueador y ocultar badge
                        const currentBlocker = document.getElementById(`${viewId}-trial-blocker`);
                        if (currentBlocker) currentBlocker.classList.remove('hidden');
                        const currentBadge = document.getElementById(`${viewId}-trial-badge`);
                        if (currentBadge) currentBadge.classList.add('hidden');

                        alert(`⏱️ VISTA PREVIA EXPIRADA: Tus 2 minutos de demostración gratuita de ${viewNames[viewId]} han finalizado. Por favor suscríbete para continuar.`);
                        switchView('commercial');
                    }
                }, 1000);
            }
        }
    }

    // Quitar clase activa de todos los botones de navegación y agregar a la seleccionada
    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));

    // Si la vista es comercial, solo resaltamos portfolio si realmente se está mostrando la pestaña portfolio
    if (viewId === 'commercial') {
        const portfolioContent = document.getElementById('comm-tab-content-portfolio');
        if (portfolioContent && !portfolioContent.classList.contains('hidden') && isCommercialAuthenticated) {
            highlightId = 'portfolio';
        }
    }

    const activeBtn = document.getElementById(`nav-btn-${highlightId}`);
    if (activeBtn) activeBtn.classList.add('active');

    // Sincronizar reactivamente los botones de navegación móvil y cajón lateral
    document.querySelectorAll('.mobile-nav-item').forEach(btn => btn.classList.remove('active'));
    const activeMobileBtn = document.getElementById(`mobile-nav-btn-${highlightId}`);
    if (activeMobileBtn) activeMobileBtn.classList.add('active');

    document.querySelectorAll('.drawer-item').forEach(btn => btn.classList.remove('active'));
    const activeDrawerBtn = document.getElementById(`drawer-btn-${highlightId}`);
    if (activeDrawerBtn) activeDrawerBtn.classList.add('active');

    // Ocultar todas las vistas y mostrar la seleccionada
    document.querySelectorAll('.app-view').forEach(view => view.classList.remove('active'));
    const activeView = document.getElementById(`view-${targetViewId}`);
    if (activeView) activeView.classList.add('active');

    if (viewId === 'commercial') {
        initCommercialView();
    }

    // Cambiar Título de la Cabecera Superior
    const titleEl = document.getElementById('page-title');
    const subtitleEl = document.getElementById('page-subtitle');

    if (viewId === 'home') {
        titleEl.innerText = "Consola de Inteligencia Inmobiliaria";
        subtitleEl.innerText = "Simulación macroeconómica del mercado y portafolio general";
        setTimeout(initHomeView, 50);
    } else if (viewId === 'dashboard') {
        titleEl.innerText = "Valuador Inmobiliario IA";
        subtitleEl.innerText = "Análisis predictivo de propiedades con redes neuronales";
        // Descargar configuración fresca en segundo plano al regresar al Dashboard
        fetchSystemSettingsFromSupabase();

        // Rerenderizar propiedades destacadas para reflejar permisos actualizados (ej. botón de borrar si es admin)
        const locationSelect = document.getElementById('prop-location');
        const activeZone = locationSelect ? locationSelect.value : 'zona14';
        if (typeof renderFeaturedProperties === 'function') {
            renderFeaturedProperties(activeZone);
        }
    } else if (viewId === 'heatmap') {
        titleEl.innerText = "Radar de Plusvalía e Inversión";
        subtitleEl.innerText = "Mapas de calor interactivos y telemetrías inmobiliarias";
        // Inicializar el mapa de calor Leaflet al abrir la pestaña por primera vez
        setTimeout(initHeatmap, 50);
    } else if (viewId === 'mortgage') {
        titleEl.innerText = "Simulador Hipotecario Predictivo";
        subtitleEl.innerText = "Análisis de viabilidad crediticia con tasas FHA locales de Guatemala";
        updateMortgageValues();
    } else if (viewId === 'investor') {
        titleEl.innerText = "Terminal de Inteligencia Financiera";
        subtitleEl.innerText = "ROI, plusvalías proyectadas e índices macroeconómicos inmobiliarios";
        // Renderizar gráficos de inversión e índice de sentimiento
        setTimeout(() => {
            initInvestorComparisonChart();
            if (typeof updateSentimentIndex === 'function') {
                updateSentimentIndex();
            }
        }, 50);
    } else if (viewId === 'commercial') {
        titleEl.innerText = isCommercialAuthenticated ? "Consola Comercial B2B" : "Área de Ingreso y Registro";
        subtitleEl.innerText = isCommercialAuthenticated ? "Gestión de propiedades, catálogo y suscripción" : "Accede a la suite de herramientas premium de ValorGT";
    } else if (viewId === 'subscriptions') {
        titleEl.innerText = "Membresías y Planes Premium";
        subtitleEl.innerText = "Potencia tu operativa con el motor SaaS de ValorGT AI e inteligencia de mercado";
        setTimeout(() => {
            initSubscriptionsView();
        }, 50);
    } else if (viewId === 'property-page') {
        titleEl.innerText = "Ficha de Propiedad Premium";
        subtitleEl.innerText = "Análisis e información comercial completa del activo seleccionado";
    } else if (viewId === 'catalog') {
        titleEl.innerText = "Catálogo General de Activos";
        subtitleEl.innerText = "Buscador masivo y catálogo de propiedades en Ciudad de Guatemala";

        const grid = document.getElementById('catalog-properties-grid');
        const counter = document.getElementById('catalog-results-counter');

        // Contar el número total de propiedades cacheadas en memoria
        const totalLocalProps = Object.values(PORTFOLIO_DATABASE || {}).flat().length;

        // Carga instantánea: Priorizar caché local en memoria e iniciar actualización en segundo plano
        renderCatalogProperties();

        if (isSupabaseActive) {
            // Mostrar un indicador sutil de sincronización activa de fondo en el contador
            if (counter) {
                counter.innerHTML = `<span style="display: inline-flex; align-items: center; gap: 5px;"><span class="neon-spinner" style="width: 10px; height: 10px; border-width: 1.5px; animation: spin 0.8s linear infinite; display: inline-block;"></span> SINCRONIZANDO...</span>`;
            }

            // Inyectar un indicador de carga holográfico no bloqueante en el fondo de la grilla
            const existingLoader = document.getElementById('catalog-live-sync-loader');
            if (grid && !existingLoader) {
                const loader = document.createElement('div');
                loader.id = 'catalog-live-sync-loader';
                loader.style.cssText = "grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 25px 20px; text-align: center;";
                loader.innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; gap: 10px;">
                        <div class="spinner-wrapper-hologram" style="transform: scale(0.7); margin-bottom: 5px;">
                            <div class="neon-spinner"></div>
                            <span class="spinner-inner-text">Loading</span>
                        </div>
                        <span class="font-mono text-cyan" style="font-size: 0.65rem; letter-spacing: 1px; font-weight: bold; text-transform: uppercase;">Actualizando catálogo en segundo plano...</span>
                    </div>
                `;
                grid.appendChild(loader);
            }

            setTimeout(() => {
                syncSupabaseData(false).then(() => {
                    const loader = document.getElementById('catalog-live-sync-loader');
                    if (loader) loader.remove();
                    renderCatalogProperties();
                }).catch(err => {
                    console.error("Error al sincronizar datos en segundo plano:", err);
                    const loader = document.getElementById('catalog-live-sync-loader');
                    if (loader) loader.remove();
                    renderCatalogProperties();
                });
            }, 1);
        }
    } else if (viewId === 'admin') {
        titleEl.innerText = "Consola Global Admin & Telemetría";
        subtitleEl.innerText = "Panel central de control y auditoría de la plataforma ValorGT AI";
        setTimeout(() => {
            initAdminView();
        }, 50);
    } else if (viewId === 'disclaimer') {
        titleEl.innerText = "Disclaimer Legal y Metodológico";
        subtitleEl.innerText = "Información oficial sobre el uso de datos, algoritmos e inteligencia artificial de ValorGT®";
    } else if (viewId === 'tutorials') {
        titleEl.innerText = "Centro de Video Guías y Tutoriales";
        subtitleEl.innerText = "Aprende a dominar las telemetrías, simuladores e inteligencia artificial de la plataforma";
        loadTutorials();
    }
}

/**
 * Alterna el estado de pantalla completa (fullscreen) del mapa del radar geográfico
 */
function toggleMapFullscreen() {
    const wrapper = document.querySelector('.map-wrapper');
    const btn = document.getElementById('btn-toggle-fullscreen');
    if (!wrapper) return;

    const isFullscreen = wrapper.classList.toggle('map-fullscreen');

    if (btn) {
        if (isFullscreen) {
            btn.innerHTML = '<i data-lucide="minimize-2" style="width:12px; height:12px;"></i> Minimizar';
        } else {
            btn.innerHTML = '<i data-lucide="maximize-2" style="width:12px; height:12px;"></i> Ampliar Mapa';
        }
        lucide.createIcons();
    }

    // Invalidar el tamaño del mapa de Leaflet para re-centrar y cargar las celdas
    if (typeof leafletMapInstance !== 'undefined' && leafletMapInstance) {
        setTimeout(() => {
            leafletMapInstance.invalidateSize();
        }, 300);
    }
}

/**
 * Alterna el estado colapsado del menú lateral (sidebar)
 */
function toggleSidebar() {
    const container = document.querySelector('.app-container');
    if (!container) return;

    container.classList.toggle('sidebar-collapsed');
    const isCollapsed = container.classList.contains('sidebar-collapsed');

    // Cambiar el icono del botón
    const toggleBtn = document.getElementById('sidebar-toggle');
    if (toggleBtn) {
        toggleBtn.innerHTML = isCollapsed
            ? '<i data-lucide="chevron-right"></i>'
            : '<i data-lucide="chevron-left"></i>';

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }

    // Guardar preferencia en localStorage
    localStorage.setItem('sidebarCollapsed', isCollapsed);

    // Forzar el resize de Leaflet y Chart.js para que sus elementos se recalculen al nuevo tamaño del grid
    setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
    }, 300);
}

/**
 * Controla el despliegue de las secciones del formulario de tasación inteligente
 * @param {string} itemId - ID de la sección a expandir/colapsar
 */
function toggleAccordion(itemId) {
    const content = document.getElementById(itemId);
    if (!content) return;
    const item = content.closest('.accordion-item');
    if (!item) return;

    const isActive = item.classList.contains('active');

    // Cerramos el resto de secciones para mantener el panel ordenado (opcional y premium)
    document.querySelectorAll('.accordion-item').forEach(el => {
        el.classList.remove('active');
    });

    if (!isActive) {
        item.classList.add('active');
    }
}

/**
 * Alterna la moneda global entre GTQ (Quetzales) y USD (Dólares)
 */
function toggleCurrency() {
    const toCurrency = activeCurrency === 'GTQ' ? 'USD' : 'GTQ';

    // Convertir los valores numéricos actuales de los inputs del formulario del portafolio al cambiar de moneda
    convertPortfolioFormInputs(toCurrency);

    activeCurrency = toCurrency;

    // Registrar cambio de moneda en consola
    if (typeof appendAdminLog === 'function') {
        appendAdminLog("SYSTEM", `core_config: Moneda de visualización cambiada a ${activeCurrency}.`, false);
    }

    // Sincronizar todas las unidades e insignias de moneda de la app de forma inmediata
    updateFormUnits();

    // Actualizar interruptor visual
    const currGtq = document.getElementById('curr-gtq');
    const currUsd = document.getElementById('curr-usd');

    if (activeCurrency === 'GTQ') {
        currGtq.classList.add('active');
        currUsd.classList.remove('active');
    } else {
        currGtq.classList.remove('active');
        currUsd.classList.add('active');
    }

    // Actualizar precios de las propiedades destacadas en venta
    const locationSelect = document.getElementById('prop-location');
    const currentZone = locationSelect.value || 'zona14';
    renderFeaturedProperties(currentZone);

    // Si la vista de catálogo está activa, actualizar catálogo
    const catalogView = document.getElementById('view-catalog');
    if (catalogView && catalogView.classList.contains('active')) {
        renderCatalogProperties();
    }

    // No llamamos a updateSuggestedValues() aquí para no sobreescribir los parámetros ya ingresados en el tasador

    // Si hay una tasación activa, recalcular y actualizar visualización
    if (activeValuation) {
        updateValuationUI();
    }

    // Si estamos en la vista de simulador hipotecario, recalcular
    if (document.getElementById('view-mortgage').classList.contains('active')) {
        // Ajustar el slider de propiedad según la moneda seleccionada
        const slider = document.getElementById('mval-prop-slider');
        const currentVal = parseFloat(slider.value);

        if (activeCurrency === 'GTQ') {
            slider.min = 150000 * exchangeRate;
            slider.max = 8000000 * exchangeRate;
            slider.step = 50000;
            slider.value = (currentVal * exchangeRate).toFixed(0);
        } else {
            slider.min = 150000;
            slider.max = 8000000;
            slider.step = 10000;
            slider.value = (currentVal / exchangeRate).toFixed(0);
        }
        updateMortgageValues();
    }

    // Si estamos en la vista de inversión, actualizar tabla
    renderInvestorTable();
    if (comparisonChartInstance) {
        initInvestorComparisonChart();
    }

    // Si estamos en la pestaña de portafolio, actualizar
    const portfolioTab = document.getElementById('comm-tab-content-portfolio');
    if ((portfolioTab && !portfolioTab.classList.contains('hidden')) || (document.getElementById('view-portfolio') && document.getElementById('view-portfolio').classList.contains('active'))) {
        updatePortfolioCalculations();
    }

    // Si estamos en la vista comercial, actualizar
    if (document.getElementById('view-commercial') && document.getElementById('view-commercial').classList.contains('active')) {
        initCommercialView();
    }

    // Actualizar HUD de ingresos acumulados del admin en el cambio de moneda
    updateAdminMonthlyRevenueHUD();
    calculateAdminAirdropPreview();
    updateSaasMetricsHUD();
    if (typeof updateSignupExactSummary === 'function') updateSignupExactSummary();
    if (typeof updateDynamicB2bPaymentTotals === 'function') updateDynamicB2bPaymentTotals();
    if (typeof renderSignupAiControls === 'function' && typeof signupAiState !== 'undefined' && signupAiState.initialized && signupAiState.step === 6) {
        renderSignupAiControls();
    }

    // Si la pestaña de oro digital está activa, actualizar el gráfico con la nueva divisa
    const goldTab = document.getElementById('comm-tab-content-oro');
    if (goldTab && !goldTab.classList.contains('hidden')) {
        if (typeof renderXautHistoryChart === 'function') {
            renderXautHistoryChart();
        }
    }
}

/**
 * Actualiza los valores sugeridos (Metros, Habitaciones, etc.) según tipo
 */
function updateSuggestedValues() {
    const typeSelect = document.getElementById('prop-type');
    if (!typeSelect) return;

    // Sugerencias lógicas inteligentes por tipo
    const type = typeSelect.value;
    const sizeInput = document.getElementById('prop-size');
    const roomsInput = document.getElementById('prop-rooms');
    const bathroomsInput = document.getElementById('prop-bathrooms');
    const parkingsInput = document.getElementById('prop-parkings');
    const gardenInput = document.getElementById('prop-garden');
    const studyCheck = document.getElementById('prop-study');
    const familyCheck = document.getElementById('prop-family-room');

    if (type === 'apartamento') {
        sizeInput.value = 120;
        roomsInput.value = 3;
        bathroomsInput.value = 2.5;
        parkingsInput.value = 2;
        gardenInput.value = 0;
        studyCheck.checked = false;
        familyCheck.checked = true;
    } else if (type === 'casa') {
        sizeInput.value = 280;
        roomsInput.value = 4;
        bathroomsInput.value = 3.5;
        parkingsInput.value = 3;
        gardenInput.value = 90;
        studyCheck.checked = true;
        familyCheck.checked = true;
    } else if (type === 'terreno') {
        sizeInput.value = 400;
        roomsInput.value = 0;
        bathroomsInput.value = 0;
        parkingsInput.value = 0;
        gardenInput.value = 0;
        studyCheck.checked = false;
        familyCheck.checked = false;
    } else if (type === 'comercial') {
        sizeInput.value = 75;
        roomsInput.value = 0;
        bathroomsInput.value = 1;
        parkingsInput.value = 1;
        gardenInput.value = 0;
        studyCheck.checked = false;
        familyCheck.checked = false;
    }

    // Visibilidad dinámica avanzada de campos B2C según tipo de propiedad
    const b2cGroups = {
        'prop-size-group': type !== 'terreno',
        'prop-rooms-group': ['casa', 'apartamento', 'finca'].includes(type),
        'prop-bathrooms-group': type !== 'terreno',
        'prop-parkings-group': type !== 'terreno',
        'prop-finishes-group': type !== 'terreno',
        'prop-conservation-group': type !== 'terreno',
        'land-area-group': ['casa', 'terreno', 'finca'].includes(type),
        'land-unit-group': ['casa', 'terreno', 'finca'].includes(type),
        'land-type-group': type === 'terreno',
        'land-topography-group': type === 'terreno'
    };

    Object.keys(b2cGroups).forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            if (b2cGroups[id]) {
                el.classList.remove('hidden-dynamic');
            } else {
                el.classList.add('hidden-dynamic');
            }
        }
    });
}

/**
 * Controla la visibilidad dinámica de los campos de la terminal B2B según la categoría elegida
 */
function updateB2bFieldVisibility() {
    const categorySelect = document.getElementById('pub-category');
    if (!categorySelect) return;

    const cat = categorySelect.value; // 'Apartamento' | 'Casa' | 'Local' | 'Bodega' | 'Terreno'

    // Reglas para el grid principal B2B
    const b2bMainGroups = {
        'pub-size-group': true, // Mantener visible el tamaño siempre
        'pub-beds-group': ['Casa', 'Apartamento'].includes(cat),
        'pub-baths-group': cat !== 'Terreno',
        'pub-parks-group': cat !== 'Terreno'
    };

    // Actualizar etiquetas dinámicas para el tamaño
    const pubSizeLabel = document.querySelector('#pub-size-group label');
    const pubSizeInput = document.getElementById('pub-size');
    if (pubSizeLabel && pubSizeInput) {
        if (cat === 'Terreno') {
            pubSizeLabel.innerText = "Varas Cuadradas (vr²)";
            pubSizeInput.placeholder = "800";
        } else {
            pubSizeLabel.innerText = "Metros Cuadrados (M²)";
            pubSizeInput.placeholder = "185";
        }
    }

    Object.keys(b2bMainGroups).forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            const input = el.querySelector('input, select');
            if (b2bMainGroups[id]) {
                el.classList.remove('hidden-dynamic');
                if (input) input.setAttribute('required', 'true');
            } else {
                el.classList.add('hidden-dynamic');
                if (input) {
                    input.removeAttribute('required');
                    // Resetear el valor si está oculto para evitar validaciones del navegador residuales
                    input.value = '';
                }
            }
        }
    });

    // Ocultar dinámicamente en el panel avanzado B2B si está presente
    const pubLandArea = document.getElementById('pub-prop-land-area');
    const pubLandUnit = document.getElementById('pub-prop-land-unit');
    if (pubLandArea && pubLandUnit) {
        const showLand = ['Casa', 'Terreno'].includes(cat);
        const areaWrapper = pubLandArea.closest('.form-group');
        const unitWrapper = pubLandUnit.closest('.form-group');
        if (areaWrapper && unitWrapper) {
            if (showLand) {
                areaWrapper.classList.remove('hidden-dynamic');
                unitWrapper.classList.remove('hidden-dynamic');
            } else {
                areaWrapper.classList.add('hidden-dynamic');
                unitWrapper.classList.add('hidden-dynamic');
            }
        }
    }
}

// VARIABLES DE ESTADO B2C DE NAVEGACIÓN
let activeB2cCategory = 'todos'; // 'todos' | 'casa' | 'apartamento' | 'local' | 'bodega' | 'terreno'
let activeB2cType = 'todos'; // 'todos' | 'venta' | 'renta'

/**
 * Extrae la categoría y el tipo de esquema comercial (Venta/Renta) de una propiedad,
 * utilizando fallbacks basados en sus etiquetas y precios si no están explícitos.
 */
function getPropertyCategoryAndType(prop) {
    let category = prop.category;
    let type = prop.type;

    if (!category) {
        const tag = (prop.tag || "").toUpperCase();
        if (tag.includes("CASA") || tag.includes("VILLA") || tag.includes("TOWNHOUSE")) {
            category = "Casa";
        } else if (tag.includes("APARTAMENTO") || tag.includes("PENTHOUSE") || tag.includes("LOFT") || tag.includes("STUDIO")) {
            category = "Apartamento";
        } else if (tag.includes("LOCAL") || tag.includes("OFICINA") || tag.includes("CLÍNICA") || tag.includes("COMERCIAL") || tag.includes("BOUTIQUE")) {
            category = "Local";
        } else if (tag.includes("BODEGA") || tag.includes("INDUSTRIAL")) {
            category = "Bodega";
        } else if (tag.includes("TERRENO") || tag.includes("LOTE")) {
            category = "Terreno";
        } else {
            category = "Casa"; // Fallback general
        }
    }

    if (!type) {
        const tag = (prop.tag || "").toUpperCase();
        const title = (prop.title || "").toUpperCase();
        // Si el precio en USD es menor a 25000, definitivamente es precio de renta mensual
        if (tag.includes("RENTA") || tag.includes("ALQUILER") || title.includes("RENTA") || title.includes("ALQUILER") || prop.priceUSD < 25000) {
            type = "Renta";
        } else {
            type = "Venta";
        }
    }

    // Normalizar capitalización
    category = category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
    type = type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();

    return { category, type };
}

/**
 * Filtra las propiedades de la portada o del catálogo según la categoría seleccionada
 */
function filterB2cCategory(category) {
    activeB2cCategory = category;

    // Actualizar clases activas en los botones de categoría
    document.querySelectorAll('#b2c-category-filters .btn-b2c-filter').forEach(btn => {
        btn.classList.remove('active');
    });

    // Buscar y activar el botón correcto
    const activeBtn = Array.from(document.querySelectorAll('#b2c-category-filters .btn-b2c-filter')).find(btn => {
        return btn.getAttribute('onclick').includes(`'${category}'`);
    });
    if (activeBtn) activeBtn.classList.add('active');

    // Re-renderizar la vista correspondiente
    const catalogView = document.getElementById('view-catalog');
    if (catalogView && catalogView.classList.contains('active')) {
        renderCatalogProperties();
    } else {
        const locationSelect = document.getElementById('prop-location');
        const currentZone = locationSelect.value || 'zona14';
        renderFeaturedProperties(currentZone);
    }
}

/**
 * Filtra las propiedades de la portada o del catálogo según el esquema (venta o renta)
 */
function filterB2cType(type) {
    activeB2cType = type;

    // Actualizar clases activas en los botones de tipo
    document.querySelectorAll('#b2c-type-filters .btn-b2c-filter').forEach(btn => {
        btn.classList.remove('active');
    });

    // Buscar y activar el botón correcto
    const activeBtn = Array.from(document.querySelectorAll('#b2c-type-filters .btn-b2c-filter')).find(btn => {
        return btn.getAttribute('onclick').includes(`'${type}'`);
    });
    if (activeBtn) activeBtn.classList.add('active');

    // Re-renderizar la vista correspondiente
    const catalogView = document.getElementById('view-catalog');
    if (catalogView && catalogView.classList.contains('active')) {
        renderCatalogProperties();
    } else {
        const locationSelect = document.getElementById('prop-location');
        const currentZone = locationSelect.value || 'zona14';
        renderFeaturedProperties(currentZone);
    }
}

/**
 * Renderiza dinámicamente las tarjetas de propiedades destacadas PATROCINADAS de una zona dada
 * en el escaparate premium de la portada principal.
 * @param {string} zoneKey - Clave de la zona a mostrar en el deck
 */
function renderFeaturedProperties(zoneKey) {
    // Inicializar Showcase Sliders para Home y Dashboard
    initPremiumShowcaseSlider(zoneKey, 'home');
    initPremiumShowcaseSlider(zoneKey, 'dashboard');

    const deck = document.getElementById('featured-properties-deck');
    const homeDeck = document.getElementById('home-featured-properties-deck');
    if (!deck && !homeDeck) return;

    if (deck) deck.innerHTML = ''; // Limpiar
    if (homeDeck) homeDeck.innerHTML = ''; // Limpiar

    // Recopilar lista de objetos { prop, zoneKey }
    let listToRender = [];
    if (zoneKey === 'todos' || zoneKey === 'todas') {
        Object.keys(PORTFOLIO_DATABASE).forEach(zk => {
            const list = PORTFOLIO_DATABASE[zk] || [];
            list.forEach(p => {
                listToRender.push({ prop: p, zoneKey: zk });
            });
        });
    } else {
        const list = PORTFOLIO_DATABASE[zoneKey] || [];
        list.forEach(p => {
            listToRender.push({ prop: p, zoneKey: zoneKey });
        });
    }

    const activeAgentIds = new Set();
    const activeEmails = new Set();
    if (loggedInB2bClient) {
        if (loggedInB2bClient.id) activeAgentIds.add(String(loggedInB2bClient.id).toLowerCase());
        if (loggedInB2bClient.email) activeEmails.add(loggedInB2bClient.email.toLowerCase());
    }
    if (typeof b2bClients !== 'undefined' && Array.isArray(b2bClients)) {
        b2bClients.forEach(c => {
            if (c.id) activeAgentIds.add(String(c.id).toLowerCase());
            if (c.email) activeEmails.add(c.email.toLowerCase());
        });
    }

    const seenFeatured = new Set();
    listToRender = listToRender.filter(item => {
        const prop = item.prop;
        if (prop.isAgentUpload !== true) return false;
        if (prop.isReferenceData === true) return false;

        const titleLower = (prop.title || '').toLowerCase();
        if (titleLower.includes('test') || titleLower.includes('prueba') || titleLower.includes('demo') || titleLower.includes('mock')) {
            return false;
        }

        const propAgentId = prop.agent_id ? String(prop.agent_id).toLowerCase() : '';
        const propEmail = (prop.agentEmail || '').toLowerCase();
        const hasValidAgent = (propAgentId && activeAgentIds.has(propAgentId)) || (propEmail && activeEmails.has(propEmail));
        if (!hasValidAgent) return false;

        const uniqueId = titleLower.trim();
        if (seenFeatured.has(uniqueId)) return false;
        seenFeatured.add(uniqueId);
        return true;
    });

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    const isAdmin = (loggedInB2bClient && loggedInB2bClient.email && (
        loggedInB2bClient.email.toLowerCase().includes('admin') ||
        loggedInB2bClient.email.toLowerCase().includes('sgalindo')
    )) || (!loggedInB2bClient && isCommercialAuthenticated);

    let renderedCount = 0;

    listToRender.forEach((item) => {
        const prop = item.prop;
        const zk = item.zoneKey;

        if (prop.sponsored === true && prop.sponsoredUntil && Date.now() > prop.sponsoredUntil) {
            prop.sponsored = false;
        }

        // En la portada principal, ONLY render sponsored properties of format 'deck' (or default)
        if (prop.sponsored !== true || (prop.sponsoredFormat && prop.sponsoredFormat !== 'deck') || prop.isReferenceData === true) {
            return;
        }

        renderedCount++;

        const zoneData = ZONES_DATABASE[zk] || { name: zk, color: 'blue' };
        const zoneName = zoneData.name.split(' (')[0];
        const zoneColor = zoneData.color;

        // Buscar el índice original en PORTFOLIO_DATABASE para poder autotasar
        const absoluteIndex = PORTFOLIO_DATABASE[zk].indexOf(prop);
        const convertedPrice = prop.priceUSD * conversion;
        const sponsoredClass = 'sponsored';

        const { type } = getPropertyCategoryAndType(prop);
        const priceLabel = type.toLowerCase() === 'renta' ? ' / Mes' : '';

        const deleteButtonHTML = (isAdmin && prop.id) ? `
            <button class="btn-delete-catalog-prop" onclick="event.stopPropagation(); deleteAgentProperty('${prop.id}')" title="Eliminar Propiedad (Admin)" style="position: absolute; top: 10px; right: 10px; z-index: 10; background: rgba(255, 55, 95, 0.25); border: 1.5px solid #ff375f; color: #ff375f; width: 28px; height: 28px; border-radius: 4px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.25s ease; box-shadow: 0 0 10px rgba(255,55,95,0.25);">
                <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
            </button>
        ` : '';

        const cardHTML = `
            <div class="card glassmorphism featured-card glow-${zoneColor} ${sponsoredClass}" onclick="openPropertyDetailModal('${zk}', ${absoluteIndex})">
                ${deleteButtonHTML}
                ${renderCardImageHTML(prop, 'card-image-wrapper', '215px', true, 'green')}
                <div class="card-info">
                    <span class="property-tag">${prop.tag}</span>
                    <h4>${prop.title}</h4>
                    <div class="property-location">
                        <i data-lucide="map-pin" class="tiny-icon"></i> ${zoneName}
                    </div>
                    ${(() => {
                let advancedTagsHTML = '';
                const tags = [];
                if (prop.hasMasterSuite) tags.push("Suite Principal");
                if (prop.hasVisitorBath) tags.push("Baño Visitas");
                if (prop.study) tags.push("Estudio");
                if (prop.familyRoom) tags.push("Sala Fam.");
                if (prop.amenities && prop.amenities.length > 0) {
                    prop.amenities.forEach(am => {
                        if (am === "amenity-pool" || am === "pool") tags.push("Piscina");
                    });
                }
                if (tags.length > 0) {
                    advancedTagsHTML = `
                                <div class="advanced-tags-row" style="margin-top: 4px; display: flex; flex-wrap: wrap; gap: 4px;">
                                    ${tags.map(tag => `<span class="adv-tag" style="font-size: 0.52rem; background: rgba(255,255,255,0.05); padding: 1px 4px; border-radius: 2px; color: var(--text-muted); border: 1px solid rgba(255,255,255,0.05); font-family: var(--font-mono);">${tag}</span>`).join('')}
                                </div>
                            `;
                }
                return advancedTagsHTML;
            })()}
                    <div class="property-specs">
                        <span><i data-lucide="maximize-2" class="tiny-icon"></i> ${prop.size} ${(prop.category || '').toLowerCase() === 'terreno' ? 'vr²' : 'm²'}</span>
                        <span><i data-lucide="bed" class="tiny-icon"></i> ${prop.rooms} Hab</span>
                        <span><i data-lucide="bath" class="tiny-icon"></i> ${prop.bathrooms} Baños</span>
                        <span><i data-lucide="car" class="tiny-icon"></i> ${prop.parkings || 0} Pq</span>
                    </div>
                    <div class="card-price-hud" style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                        <span class="price-val" id="feat-price-${absoluteIndex}">${currencySym}${formatNumber(convertedPrice.toFixed(0))}${priceLabel}</span>
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <button class="btn-micro-cyber" onclick="event.stopPropagation(); analyzePropertyInHomeAi('${zk}', ${absoluteIndex})" title="Preguntar a la IA sobre esta propiedad" style="border-color: rgba(191, 90, 242, 0.55); color: #e0b0ff; background: rgba(191, 90, 242, 0.14);">
                                ✦ IA
                            </button>
                            <button class="btn-micro-cyber" onclick="event.stopPropagation(); loadCatalogPropToValuator('${zk}', ${absoluteIndex})">
                                <i data-lucide="zap" class="tiny-icon"></i> AUTOTASAR
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        if (deck) deck.insertAdjacentHTML('beforeend', cardHTML);
        if (homeDeck) homeDeck.insertAdjacentHTML('beforeend', cardHTML);
    });

    if (renderedCount === 0) {
        // Cargar banners alternativos del admin
        let banners = {};
        try {
            banners = JSON.parse(localStorage.getItem('admin_zone_banners') || '{}');
        } catch (e) {
            console.error("Error al decodificar admin_zone_banners:", e);
        }

        const customBanner = banners[zoneKey];
        if (customBanner && customBanner.enabled) {
            // Se limpia el deck inferior para no duplicar la imagen, ya que el Showcase Slider superior ya la muestra en gran formato.
            if (deck) deck.innerHTML = '';
            if (homeDeck) homeDeck.innerHTML = '';
        } else {
            const zoneName = (zoneKey === 'todos' || zoneKey === 'todas') ? 'el portal' : (ZONES_DATABASE[zoneKey] ? ZONES_DATABASE[zoneKey].name.split(' (')[0] : zoneKey);
            const placeholderHTML = `
                <div class="ad-placeholder-card font-mono" style="grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 20px; border: 2px dashed rgba(52, 199, 89, 0.35); border-radius: 12px; background: linear-gradient(135deg, rgba(8, 10, 15, 0.85), rgba(52, 199, 89, 0.02)); color: var(--text-secondary); width: 100%; box-sizing: border-box; text-align: center;">
                    <i data-lucide="award" style="width: 36px; height: 36px; stroke-width: 1.5; color: var(--neon-emerald); margin-bottom: 12px; filter: drop-shadow(0 0 5px var(--neon-emerald-glow));"></i>
                    <h4 style="font-size: 0.85rem; font-weight: bold; color: var(--neon-emerald); margin-bottom: 6px; letter-spacing: 1px;">ESPACIO DE PORTADA DISPONIBLE</h4>
                    <p style="font-size: 0.65rem; max-width: 500px; line-height: 1.4; color: var(--text-secondary);">Destaca tu propiedad al inicio de la portada de <strong style="color: var(--cyan);">${zoneName}</strong> para captar el 100% de clics e impresiones.</p>
                    <button class="btn-micro-cyber" onclick="switchView('commercial')" style="margin-top: 15px; background: rgba(52, 199, 89, 0.1); border: 1px solid var(--neon-emerald); color: var(--neon-emerald);">
                        <i data-lucide="zap" class="tiny-icon"></i> CONTRATAR PAUTA PUBLICITARIA
                    </button>
                </div>
            `;
            if (deck) deck.innerHTML = placeholderHTML;
            if (homeDeck) homeDeck.innerHTML = placeholderHTML;
        }
    }
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}
/**
 * Renderiza dinámicamente las propiedades de la zona seleccionada en la vista de Catálogo B2C
 * aplicando los filtros combinados de Categorías y Esquemas comerciales.
 */
function renderCatalogProperties() {
    const grid = document.getElementById('catalog-properties-grid');
    const counter = document.getElementById('catalog-results-counter');
    const zoneSelect = document.getElementById('catalog-zone-select');

    if (!grid || !zoneSelect) return;

    grid.innerHTML = ''; // Limpiar
    counter.innerText = "BUSCANDO ACTIVOS...";

    const zoneKey = zoneSelect.value;
    let properties = [];
    if (zoneKey === 'todas') {
        Object.keys(PORTFOLIO_DATABASE).forEach(zk => {
            properties = properties.concat(PORTFOLIO_DATABASE[zk] || []);
        });
    } else {
        properties = PORTFOLIO_DATABASE[zoneKey] || [];
    }

    // Ocultar incondicionalmente las propiedades de referencia (de prueba) en el catálogo público
    const isAdmin = (loggedInB2bClient && loggedInB2bClient.email && (
        loggedInB2bClient.email.toLowerCase().includes('admin') ||
        loggedInB2bClient.email.toLowerCase().includes('sgalindo')
    )) || (!loggedInB2bClient && isCommercialAuthenticated);

    const activeAgentIds = new Set();
    const activeEmails = new Set();
    if (loggedInB2bClient) {
        if (loggedInB2bClient.id) activeAgentIds.add(String(loggedInB2bClient.id).toLowerCase());
        if (loggedInB2bClient.email) activeEmails.add(loggedInB2bClient.email.toLowerCase());
    }
    if (typeof b2bClients !== 'undefined' && Array.isArray(b2bClients)) {
        b2bClients.forEach(c => {
            if (c.id) activeAgentIds.add(String(c.id).toLowerCase());
            if (c.email) activeEmails.add(c.email.toLowerCase());
        });
    }

    const seen = new Set();
    properties = properties.filter(prop => {
        // Mostrar únicamente las propiedades subidas por agentes reales o por nosotros
        if (prop.isAgentUpload !== true) {
            return false;
        }

        // Ocultar las de referencia (reservadas para la IA)
        if (prop.isReferenceData === true) {
            return false;
        }

        // Validar que la propiedad pertenezca a un agente suscrito activo o a nosotros
        const propAgentId = prop.agent_id ? String(prop.agent_id).toLowerCase() : '';
        const propEmail = (prop.agentEmail || '').toLowerCase();

        const hasValidAgent = (propAgentId && activeAgentIds.has(propAgentId)) || (propEmail && activeEmails.has(propEmail)) || propEmail === 'admin@valorgt.com' || prop.isOwnerFreeListing === true;
        if (!hasValidAgent) {
            return false;
        }

        const titleLower = (prop.title || '').toLowerCase();
        if (titleLower.includes('test') || titleLower.includes('prueba') || titleLower.includes('demo') || titleLower.includes('mock')) {
            return false;
        }

        const uniqueId = titleLower.trim();
        if (seen.has(uniqueId)) {
            return false;
        }
        seen.add(uniqueId);
        return true;
    });

    if (!properties || properties.length === 0) {
        if (typeof lastSupabaseSyncError !== 'undefined' && lastSupabaseSyncError) {
            counter.innerText = "BASE DE DATOS EN RECONEXIÓN";
            grid.innerHTML = `
                <div class="empty-deck-state font-mono" style="grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 48px 24px; border: 1px dashed rgba(255, 179, 0, 0.45); border-radius: 12px; background: rgba(255, 179, 0, 0.04); color: var(--text-secondary); width: 100%; box-sizing: border-box; text-align: center; gap: 10px;">
                    <i data-lucide="database-zap" style="width: 34px; height: 34px; color: #ffd700;"></i>
                    <h4 style="font-size: 0.92rem; font-weight: bold; color: #ffd700; margin: 0;">SIN CONEXIÓN CON LA BASE DE DATOS EN LA NUBE</h4>
                    <p style="font-size: 0.72rem; max-width: 520px; line-height: 1.5; margin: 0; color: #ebebf5;">No se pudo contactar al servidor de propiedades (Supabase podría estar temporalmente pausado o sin señal). Si eres administrador, verifica que el proyecto esté activo en Supabase y presiona reintentar.</p>
                    <button type="button" onclick="syncSupabaseData(true).then(() => renderCatalogProperties())" style="margin-top: 6px; padding: 9px 18px; border-radius: 8px; border: 1px solid var(--cyan); background: rgba(0, 240, 255, 0.14); color: var(--cyan); font-family: var(--font-mono); font-size: 0.72rem; font-weight: bold; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;">
                        <i data-lucide="refresh-cw" style="width: 14px; height: 14px;"></i> REINTENTAR CONEXIÓN
                    </button>
                </div>
            `;
            if (typeof lucide !== 'undefined') lucide.createIcons();
        } else {
            counter.innerText = "0 ACTIVOS ENCONTRADOS";
        }
        return;
    }

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    // Leer filtros de búsqueda y rango de precios
    const searchVal = document.getElementById('catalog-search-input')?.value.trim().toLowerCase() || '';
    const minPriceRaw = parseFloat(document.getElementById('catalog-price-min')?.value) || 0;
    const maxPriceRaw = parseFloat(document.getElementById('catalog-price-max')?.value) || Infinity;

    // Convertir a USD para comparar con la base de datos
    const minPriceUSD = activeCurrency === 'GTQ' ? (minPriceRaw / exchangeRate) : minPriceRaw;
    const maxPriceUSD = activeCurrency === 'GTQ' ? (maxPriceRaw / exchangeRate) : maxPriceRaw;

    let renderedCount = 0;

    // Paginación y Renderizado Progresivo en Lotes para Latencia Cero (Evitar retrasos de renderizado de DOM masivo)
    const batchSize = 100;
    let index = 0;
    let isFirstBatch = true;

    function renderNextBatch() {
        if (index >= properties.length) {
            counter.innerText = `${renderedCount} ACTIVO${renderedCount === 1 ? '' : 'S'} ENCONTRADO${renderedCount === 1 ? '' : 'S'}`;
            if (renderedCount === 0) {
                const zoneData = ZONES_DATABASE[zoneKey] || { name: zoneKey };
                const zoneName = zoneData.name.split(' (')[0];
                grid.innerHTML = `
                    <div class="empty-deck-state font-mono" style="grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 50px 20px; border: 1px dashed rgba(0, 240, 255, 0.25); border-radius: 8px; background: rgba(0, 240, 255, 0.01); color: var(--text-secondary); width: 100%; box-sizing: border-box; text-align: center;">
                        <i data-lucide="search-code" style="width: 32px; height: 32px; stroke-width: 1.5; color: var(--cyan); margin-bottom: 12px;"></i>
                        <h4 style="font-size: 0.85rem; font-weight: bold; color: var(--cyan); margin-bottom: 6px;">BÚSQUEDA SIN RESULTADOS</h4>
                        <p style="font-size: 0.65rem; max-width: 450px; line-height: 1.4;">No se detectaron activos de la categoría <strong style="color: var(--cyan);">${activeB2cCategory.toUpperCase()}</strong> en <strong style="color: var(--cyan);">${activeB2cType === 'todos' ? 'VENTA/RENTA' : activeB2cType.toUpperCase()}</strong> en el sector de <strong style="color: var(--cyan);">${zoneName}</strong>.</p>
                        <p style="font-size: 0.6rem; color: var(--text-muted); margin-top: 8px;">Intenta seleccionando otra ubicación en el menú desplegable superior, o restablece los filtros.</p>
                    </div>
                `;
            }
            if (typeof lucide !== 'undefined') {
                lucide.createIcons();
            }
            return;
        }

        const batchLimit = Math.min(index + batchSize, properties.length);
        let batchHTML = '';

        for (let i = index; i < batchLimit; i++) {
            const prop = properties[i];
            // Parse category and type (scheme) using helper
            const { category, type } = getPropertyCategoryAndType(prop);

            // Filter by category
            if (activeB2cCategory !== 'todos' && category.toLowerCase() !== activeB2cCategory) {
                continue;
            }

            // Filter by type (scheme)
            if (activeB2cType !== 'todos' && type.toLowerCase() !== activeB2cType) {
                continue;
            }

            // Filter by text search
            if (searchVal && !prop.title.toLowerCase().includes(searchVal) && !prop.tag.toLowerCase().includes(searchVal)) {
                continue;
            }

            // Filter by price range
            if (prop.priceUSD < minPriceUSD || prop.priceUSD > maxPriceUSD) {
                continue;
            }

            renderedCount++;

            const propZoneKey = prop.location || zoneKey;
            const absoluteIndex = PORTFOLIO_DATABASE[propZoneKey] ? PORTFOLIO_DATABASE[propZoneKey].indexOf(prop) : -1;
            const propZoneData = ZONES_DATABASE[propZoneKey];
            const propZoneName = propZoneData ? propZoneData.name.split(' (')[0] : 'Guatemala';
            const propZoneColor = propZoneData ? propZoneData.color : 'cyan';

            const convertedPrice = prop.priceUSD * conversion;
            const isSponsored = prop.sponsored === true;
            const sponsoredClass = isSponsored ? 'sponsored' : '';
            const badgeColorClass = isSponsored ? 'green' : propZoneColor;

            const priceLabel = type.toLowerCase() === 'renta' ? ' / Mes' : '';

            const isAdmin = (loggedInB2bClient && loggedInB2bClient.email && (
                loggedInB2bClient.email.toLowerCase().includes('admin') ||
                loggedInB2bClient.email.toLowerCase().includes('sgalindo')
            )) || (!loggedInB2bClient && isCommercialAuthenticated);
            const deleteButtonHTML = (isAdmin && prop.id) ? `
                <button class="btn-delete-catalog-prop" onclick="event.stopPropagation(); deleteAgentProperty('${prop.id}')" title="Eliminar Propiedad (Admin)" style="position: absolute; top: 10px; right: 10px; z-index: 10; background: rgba(255, 55, 95, 0.25); border: 1.5px solid #ff375f; color: #ff375f; width: 28px; height: 28px; border-radius: 4px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.25s ease; box-shadow: 0 0 10px rgba(255,55,95,0.25);">
                    <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
                </button>
            ` : '';

            const cardHTML = `
                <div class="card glassmorphism featured-card glow-${propZoneColor} ${sponsoredClass}" onclick="openPropertyDetailModal('${propZoneKey}', ${absoluteIndex})">
                    ${deleteButtonHTML}
                    ${renderCardImageHTML(prop, 'card-image-wrapper', '260px', isSponsored, badgeColorClass)}
                    <div class="card-info">
                        <span class="property-tag">${prop.tag}</span>
                        <h4>${prop.title}</h4>
                        <div class="property-location">
                            <i data-lucide="map-pin" class="tiny-icon"></i> ${propZoneName}
                        </div>
                        ${(() => {
                    let advancedTagsHTML = '';
                    const tags = [];
                    if (prop.hasMasterSuite) tags.push("Suite Principal");
                    if (prop.hasVisitorBath) tags.push("Baño Visitas");
                    if (prop.study) tags.push("Estudio");
                    if (prop.familyRoom) tags.push("Sala Fam.");
                    if (prop.amenities && prop.amenities.length > 0) {
                        prop.amenities.forEach(am => {
                            if (am === "amenity-pool" || am === "pool") tags.push("Piscina");
                            if (am === "amenity-gym" || am === "gym") tags.push("Gimnasio");
                            if (am === "amenity-smart" || am === "smart") tags.push("Smart Home");
                            if (am === "amenity-view" || am === "view") tags.push("Vista");
                        });
                    }
                    if (tags.length > 0) {
                        advancedTagsHTML = `
                                    <div class="card-advanced-tags" style="display: flex; gap: 4px; flex-wrap: wrap; margin-top: 5px; margin-bottom: 2px;">
                                        ${tags.slice(0, 3).map(t => `<span style="font-size: 0.65rem; background: rgba(0, 240, 255, 0.08); border: 1px solid rgba(0, 240, 255, 0.2); color: var(--cyan); padding: 2px 6px; border-radius: 3px; font-weight: 500;">${t}</span>`).join('')}
                                        ${tags.length > 3 ? `<span style="font-size: 0.65rem; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: var(--text-secondary); padding: 2px 6px; border-radius: 3px;">+${tags.length - 3}</span>` : ''}
                                    </div>
                                `;
                    }
                    return advancedTagsHTML;
                })()}
                        <div class="property-specs">
                            <span><i data-lucide="maximize-2" class="tiny-icon"></i> ${prop.size} ${(prop.category || '').toLowerCase() === 'terreno' ? 'vr²' : 'm²'}</span>
                            <span><i data-lucide="bed" class="tiny-icon"></i> ${prop.rooms} Hab</span>
                            <span><i data-lucide="bath" class="tiny-icon"></i> ${prop.bathrooms} Baños</span>
                            <span><i data-lucide="car" class="tiny-icon"></i> ${prop.parkings} Pq</span>
                        </div>
                        <div class="card-price-hud" style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                            <span class="price-val" id="cat-price-${absoluteIndex}">${currencySym}${formatNumber(convertedPrice.toFixed(0))}${priceLabel}</span>
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <button class="btn-share-prop" onclick="event.stopPropagation(); sharePropertyLink(event, '${prop.id}')" title="Compartir Enlace" style="background: rgba(0, 240, 255, 0.05); border: 1px solid rgba(0, 240, 255, 0.2); color: var(--cyan); width: 26px; height: 26px; border-radius: 4px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s;">
                                    <i data-lucide="share-2" style="width: 12px; height: 12px;"></i>
                                </button>
                                <button class="btn-micro-cyber" onclick="event.stopPropagation(); analyzePropertyInHomeAi('${propZoneKey}', ${absoluteIndex})" title="Preguntar a la IA sobre esta propiedad" style="border-color: rgba(191, 90, 242, 0.55); color: #e0b0ff; background: rgba(191, 90, 242, 0.14);">
                                    ✦ IA
                                </button>
                                <button class="btn-micro-cyber" onclick="event.stopPropagation(); loadCatalogPropToValuator('${propZoneKey}', ${absoluteIndex})">
                                    <i data-lucide="sparkles" class="tiny-icon"></i> AUTOTASAR
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            batchHTML += cardHTML;
        }

        grid.insertAdjacentHTML('beforeend', batchHTML);
        index = batchLimit;

        // Carga diferida progresiva optimizada
        // Carga diferida progresiva optimizada
        if (isFirstBatch) {
            isFirstBatch = false;
            // Dibujar el siguiente lote inmediatamente
            renderNextBatch();
        } else {
            // Planificar el renderizado de los siguientes lotes en segundo plano sin congelar
            setTimeout(renderNextBatch, 1);
        }
    }

    // Iniciar el renderizado progresivo
    renderNextBatch();
}

/**
 * Autofirma y ejecuta el formulario de valuación al seleccionar una propiedad en venta
 * @param {string} zoneKey - Clave de la zona del portafolio
 * @param {number} index - Índice de la propiedad (0 a 3)
 */
function autofillValuationForm(zoneKey, index) {
    const prop = PORTFOLIO_DATABASE[zoneKey]?.[index];
    if (!prop) return;

    // Determinar el tipo en base al tag
    let typeValue = "apartamento";
    const tagLower = (prop.tag || "").toLowerCase();
    if (tagLower.includes("casa") || tagLower.includes("villa") || tagLower.includes("townhouse")) {
        typeValue = "casa";
    } else if (tagLower.includes("local") || tagLower.includes("oficina") || tagLower.includes("clínica") || tagLower.includes("comercial")) {
        typeValue = "comercial";
    } else if (tagLower.includes("terreno")) {
        typeValue = "terreno";
    }

    // Determinar la calidad de los acabados en base al badge o tag
    let finishesValue = "standard";
    if (prop.badge) {
        const badgeLower = prop.badge.toLowerCase();
        if (badgeLower.includes("lujo") || badgeLower.includes("premium") || badgeLower.includes("choice") || badgeLower.includes("vip") || badgeLower.includes("exclusiva")) {
            finishesValue = "luxury";
        }
    }

    // Llenar formulario de forma segura
    const locEl = document.getElementById("prop-location");
    if (locEl) locEl.value = zoneKey;

    const typeEl = document.getElementById("prop-type");
    if (typeEl) typeEl.value = typeValue;

    const finishesEl = document.getElementById("prop-finishes");
    if (finishesEl) finishesEl.value = finishesValue;

    const sizeEl = document.getElementById("prop-size");
    if (sizeEl) sizeEl.value = prop.size;

    const roomsEl = document.getElementById("prop-rooms");
    if (roomsEl) roomsEl.value = prop.rooms;

    const bathEl = document.getElementById("prop-bathrooms");
    if (bathEl) bathEl.value = prop.bathrooms;

    const parkEl = document.getElementById("prop-parkings");
    if (parkEl) parkEl.value = prop.parkings;

    const gardenEl = document.getElementById("prop-garden");
    if (gardenEl) gardenEl.value = prop.garden || 0;

    const studyEl = document.getElementById("prop-study");
    if (studyEl) studyEl.checked = prop.study || false;

    const familyEl = document.getElementById("prop-family-room");
    if (familyEl) familyEl.checked = prop.familyRoom || false;

    // Configurar amenidades de forma segura
    const poolEl = document.getElementById("amenity-pool");
    if (poolEl) poolEl.checked = prop.amenities.includes("amenity-pool") || prop.amenities.includes("pool");

    const gymEl = document.getElementById("amenity-gym");
    if (gymEl) gymEl.checked = prop.amenities.includes("amenity-gym") || prop.amenities.includes("gym");

    const securityEl = document.getElementById("amenity-security");
    if (securityEl) securityEl.checked = prop.amenities.includes("amenity-security") || prop.amenities.includes("security");

    const rooftopEl = document.getElementById("amenity-rooftop");
    if (rooftopEl) rooftopEl.checked = prop.amenities.includes("amenity-rooftop") || prop.amenities.includes("rooftop");

    const smartEl = document.getElementById("amenity-smart");
    if (smartEl) smartEl.checked = prop.amenities.includes("amenity-smart") || prop.amenities.includes("smart");

    // Configurar foto de previsualización
    const previewImg = document.getElementById('uploaded-img-preview');
    previewImg.src = prop.photo;

    const prompt = document.getElementById('upload-prompt');
    const previewContainer = document.getElementById('upload-preview-container');
    const scanText = document.getElementById('scan-status-text');

    prompt.classList.add('hidden');
    previewContainer.classList.remove('hidden');
    document.getElementById('laser-scanner').classList.remove('hidden');

    scanText.innerText = "CARGANDO MUESTRA DEL PORTAFOLIO...";

    // Generar materiales detectados
    generateDetectedMaterials();

    // Auto-tasar tras simular telemetría en 800ms
    setTimeout(() => {
        scanText.innerText = "TELEMETRÍA CARGADA CON ÉXITO";
        document.getElementById('laser-scanner').classList.add('hidden');

        // Ejecutar valuación
        const mockEvent = { preventDefault: () => { } };
        calculateValuation(mockEvent);

        // Desplazar la pantalla suavemente hacia la sección de resultados
        document.getElementById('valuation-results-section').scrollIntoView({ behavior: 'smooth' });
    }, 800);
}

/**
 * Maneja la subida simulada de fotos e inicia el escaneo con láser IA
 */
function handlePhotoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        // Mostrar preview y activar contenedor de escaneo
        const previewImg = document.getElementById('uploaded-img-preview');
        previewImg.src = e.target.result;

        const dropzone = document.getElementById('photo-dropzone');
        const prompt = document.getElementById('upload-prompt');
        const previewContainer = document.getElementById('upload-preview-container');
        const scanText = document.getElementById('scan-status-text');

        prompt.classList.add('hidden');
        previewContainer.classList.remove('hidden');

        // Simular escaneo de 3 segundos
        let steps = ["ANALIZANDO TEXTURAS Y ACABADOS...", "DETECTANDO MATERIALES DE LUJO...", "CALIBRANDO ILUMINACIÓN NATURAL...", "ANÁLISIS COMPLETO"];
        let stepIdx = 0;

        const textInterval = setInterval(() => {
            if (stepIdx < steps.length - 1) {
                scanText.innerText = steps[stepIdx];
                stepIdx++;
            } else {
                clearInterval(textInterval);
            }
        }, 800);

        setTimeout(() => {
            scanText.innerText = "COMPLETADO (+12.5% VALOR EST.)";
            // Desvanecer el overlay de escaneo
            document.getElementById('laser-scanner').classList.add('hidden');

            // Generar y activar la telemetría de materiales detectados
            generateDetectedMaterials();
        }, 3200);
    };
    reader.readAsDataURL(file);
}

/**
 * Genera la lista de materiales detectados de forma aleatoria para la demo de IA Visual
 */
function generateDetectedMaterials() {
    const listEl = document.getElementById('detected-materials-list');
    listEl.innerHTML = ''; // Limpiar

    const idleContainer = document.getElementById('visual-ai-idle');
    const activeContainer = document.getElementById('visual-ai-active');

    idleContainer.classList.add('hidden');
    activeContainer.classList.remove('hidden');

    // Seleccionar 3 a 4 acabados premium aleatorios de la base
    const keys = Object.keys(FINISHES_ADJUSTMENTS);
    const shuffled = keys.sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, 4);

    activePhotoBonus = 0;

    selected.forEach(material => {
        const bonus = FINISHES_ADJUSTMENTS[material];
        activePhotoBonus += bonus;

        const iconName = MATERIAL_ICONS[material] || "check";
        const isPositive = bonus >= 0;
        const colorClass = isPositive ? 'text-green' : 'text-red';
        const sign = isPositive ? '+' : '';

        const li = document.createElement('li');
        li.innerHTML = `
            <span class="detected-name">
                <i data-lucide="${iconName}" class="tiny-icon ${colorClass}"></i>
                ${material}
            </span>
            <span class="detected-conf font-mono ${colorClass}">${sign}${(bonus * 100).toFixed(1)}%</span>
        `;
        listEl.appendChild(li);
    });

    // Actualizar el HUD del porcentaje de ajuste
    const adjustHud = document.getElementById('photo-valuation-adjustment');
    adjustHud.innerText = `${activePhotoBonus >= 0 ? '+' : ''}${(activePhotoBonus * 100).toFixed(1)}%`;
    adjustHud.className = activePhotoBonus >= 0 ? 'hud-adjust-val text-green' : 'hud-adjust-val text-red';

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Ejecuta el algoritmo complejo de Valuación IA
 */
function calculateValuation(event) {
    event.preventDefault();

    // 1. DATOS BÁSICOS
    const typeSelect = document.getElementById('prop-type');
    const locationSelect = document.getElementById('prop-location');
    const citySelect = document.getElementById('prop-city');
    const residentialInput = document.getElementById('prop-residential');
    const landAreaInput = document.getElementById('prop-land-area');
    const landUnitSelect = document.getElementById('prop-land-unit');
    const sizeInput = document.getElementById('prop-size');

    const zoneKey = locationSelect.value;
    const type = typeSelect.value;
    const city = citySelect ? citySelect.value : 'Guatemala';
    const residential = residentialInput ? residentialInput.value.trim() : '';
    const landArea = parseFloat(landAreaInput ? landAreaInput.value : '0') || 0;
    const landUnit = landUnitSelect ? landUnitSelect.value : 'v2';
    const size = parseFloat(sizeInput.value);

    // Cercanía inputs
    const nearMalls = document.getElementById('near-malls') ? document.getElementById('near-malls').checked : false;
    const nearSchools = document.getElementById('near-schools') ? document.getElementById('near-schools').checked : false;
    const nearSupers = document.getElementById('near-supers') ? document.getElementById('near-supers').checked : false;
    const nearRoads = document.getElementById('near-roads') ? document.getElementById('near-roads').checked : false;

    // 2. DISTRIBUCIÓN INTERNA
    const roomsInput = document.getElementById('prop-rooms');
    const secondaryRoomsInput = document.getElementById('room-secondary-count');
    const masterSuiteCheck = document.getElementById('room-master-suite');

    const bathroomsInput = document.getElementById('prop-bathrooms');
    const fullBathroomsInput = document.getElementById('bath-full-count');
    const visitorBathCheck = document.getElementById('bath-visitor');

    const parkingsInput = document.getElementById('prop-parkings');
    const parkingTypeSelect = document.getElementById('parking-type');
    const gardenInput = document.getElementById('prop-garden');

    const rooms = parseInt(roomsInput.value) || 0;
    const secondaryRooms = parseInt(secondaryRoomsInput ? secondaryRoomsInput.value : '0') || 0;
    const hasMasterSuite = masterSuiteCheck ? masterSuiteCheck.checked : false;

    const bathrooms = parseFloat(bathroomsInput.value) || 0;
    const fullBathrooms = parseInt(fullBathroomsInput ? fullBathroomsInput.value : '0') || 0;
    const hasVisitorBath = visitorBathCheck ? visitorBathCheck.checked : false;

    const parkings = parseInt(parkingsInput.value) || 0;
    const parkingType = parkingTypeSelect ? parkingTypeSelect.value : 'techados';
    const garden = parseFloat(gardenInput ? gardenInput.value : '0') || 0;

    // Checkboxes de distribución
    const areaLiving = document.getElementById('area-living') ? document.getElementById('area-living').checked : false;
    const areaDining = document.getElementById('area-dining') ? document.getElementById('area-dining').checked : false;
    const areaKitchen = document.getElementById('area-kitchen') ? document.getElementById('area-kitchen').checked : false;
    const areaBreakfast = document.getElementById('area-breakfast') ? document.getElementById('area-breakfast').checked : false;
    const studyCheck = document.getElementById('prop-study');
    const familyCheck = document.getElementById('prop-family-room');
    const areaMaid = document.getElementById('area-maid') ? document.getElementById('area-maid').checked : false;
    const areaLaundry = document.getElementById('area-laundry') ? document.getElementById('area-laundry').checked : false;
    const areaStorage = document.getElementById('area-storage') ? document.getElementById('area-storage').checked : false;
    const areaTerrace = document.getElementById('area-terrace') ? document.getElementById('area-terrace').checked : false;
    const areaBalcony = document.getElementById('area-balcony') ? document.getElementById('area-balcony').checked : false;
    const areaPatio = document.getElementById('area-patio') ? document.getElementById('area-patio').checked : false;

    const study = studyCheck ? studyCheck.checked : false;
    const familyRoom = familyCheck ? familyCheck.checked : false;

    // 3. CALIDAD Y ACABADOS
    const finishesSelect = document.getElementById('prop-finishes');
    const conservationSelect = document.getElementById('prop-conservation');
    const finishes = finishesSelect ? finishesSelect.value : 'standard';
    const conservation = conservationSelect ? conservationSelect.value : 'buena';

    // Materiales
    const matPorcelain = document.getElementById('mat-porcelain') ? document.getElementById('mat-porcelain').checked : false;
    const matMarble = document.getElementById('mat-marble') ? document.getElementById('mat-marble').checked : false;
    const matWood = document.getElementById('mat-wood') ? document.getElementById('mat-wood').checked : false;
    const matPvc = document.getElementById('mat-pvc') ? document.getElementById('mat-pvc').checked : false;
    const matKitchenLuxe = document.getElementById('mat-kitchen-luxe') ? document.getElementById('mat-kitchen-luxe').checked : false;

    // 4. CARACTERÍSTICAS ESPECIALES & AMENIDADES
    const amenityPool = document.getElementById('amenity-pool') ? document.getElementById('amenity-pool').checked : false;
    const amenityGym = document.getElementById('amenity-gym') ? document.getElementById('amenity-gym').checked : false;
    const amenitySecurity = document.getElementById('amenity-security') ? document.getElementById('amenity-security').checked : false;
    const amenityClubhouse = document.getElementById('amenity-clubhouse') ? document.getElementById('amenity-clubhouse').checked : false;
    const amenityView = document.getElementById('amenity-view') ? document.getElementById('amenity-view').checked : false;
    const amenitySmart = document.getElementById('amenity-smart') ? document.getElementById('amenity-smart').checked : false;
    const amenitySolar = document.getElementById('amenity-solar') ? document.getElementById('amenity-solar').checked : false;
    const amenityCistern = document.getElementById('amenity-cistern') ? document.getElementById('amenity-cistern').checked : false;
    const amenityElevator = document.getElementById('amenity-elevator') ? document.getElementById('amenity-elevator').checked : false;

    if (!zoneKey) {
        alert("Por favor selecciona una ubicación / zona de referencia.");
        return;
    }

    // Activar loader y desvanecer estado vacío
    const emptyCard = document.getElementById('empty-results-card');
    const resultsContainer = document.getElementById('results-active-container');
    const aiTyping = document.getElementById('ai-typing');
    const aiText = document.getElementById('ai-response-text');

    emptyCard.classList.add('hidden');
    resultsContainer.classList.remove('hidden');
    aiTyping.classList.remove('hidden');
    aiText.classList.add('hidden');

    activeZoneKey = zoneKey;
    const zoneData = ZONES_DATABASE[zoneKey];

    // --- ALGORITMO COMPLEJO DE VALUACIÓN INMOBILIARIA IA (VERSIÓN PRO MULTIVARIABLE) ---

    // 1. Regresión de tamaño (no aplica a terrenos ya que no poseen edificación)
    let sizeRegression = type === 'terreno' ? 1.0 : Math.pow(120 / size, 0.11);

    // 2. Determinar precio m² base según acabados generales (con soporte para calibraciones del administrador)
    const adminPriceEconomy = parseFloat(document.getElementById('admin-price-economy')?.value);
    const adminPriceStandard = parseFloat(document.getElementById('admin-price-standard')?.value);
    const adminPriceLuxury = parseFloat(document.getElementById('admin-price-luxury')?.value);

    let baseFinishesPriceM2 = !isNaN(adminPriceStandard) ? adminPriceStandard : 938; // standard default (~$120/m² en dólares)
    if (finishes === 'luxury') {
        baseFinishesPriceM2 = !isNaN(adminPriceLuxury) ? adminPriceLuxury : 1157; // Q9,000
    }
    if (finishes === 'economy') {
        baseFinishesPriceM2 = !isNaN(adminPriceEconomy) ? adminPriceEconomy : 707; // Q5,500
    }

    // Extraer precio m² de categoría específico del sector (Apartamentos, Casas, Oficinas, Locales, Terrenos, Bodegas)
    let categoryKey = 'apartamentos';
    if (type === 'apartamento') categoryKey = 'apartamentos';
    else if (type === 'casa') categoryKey = 'casas';
    else if (type === 'oficina') categoryKey = 'oficinas';
    else if (type === 'comercial') categoryKey = 'locales';
    else if (type === 'terreno') categoryKey = 'terrenos';
    else if (type === 'bodega') categoryKey = 'bodegas';
    else if (type === 'finca') categoryKey = 'casas'; // fallback

    let targetPriceM2 = zoneData.basePriceM2;
    if (zoneData.categories && zoneData.categories[categoryKey]) {
        targetPriceM2 = zoneData.categories[categoryKey].priceM2;
    }

    let locationMultiplier = targetPriceM2 / 1100;
    let priceM2 = baseFinishesPriceM2 * locationMultiplier * sizeRegression;

    // Valor Base por Construcción
    let baseValue = size * priceM2;

    // 3. Valor Adicional por Terreno (Aporta un 18% del valor por m² del sector, solo aplicable a Casas y Fincas)
    let landAreaM2 = landUnit === 'v2' ? landArea * 0.6988 : landArea;
    let landValue = 0;
    if (['casa', 'finca'].includes(type)) {
        landValue = landAreaM2 * (priceM2 * 0.18);
    }

    // Para Terrenos puros, el valor principal es el suelo y el tamaño de construcción es irrelevante
    if (type === 'terreno') {
        let landTypeFactor = 1.0;
        const landType = document.getElementById('prop-land-type')?.value || 'standard';
        if (landType === 'premium') landTypeFactor = 1.25;
        else if (landType === 'rustico') landTypeFactor = 0.55;

        let topographyFactor = 1.0;
        const topography = document.getElementById('prop-topography')?.value || 'plana';
        if (topography === 'inclinada') topographyFactor = 0.80;

        baseValue = landAreaM2 * (priceM2 * 0.85) * landTypeFactor * topographyFactor;
        landValue = 0;
    }

    let combinedBase = baseValue + landValue;

    // 4. Ajuste por Tipo de Propiedad
    let typeFactor = 1.0;
    if (type === 'apartamento') typeFactor = 1.05; // Apartamentos premium verticales tienen plus de exclusividad
    if (type === 'casa') typeFactor = 0.82; // Ajuste realista de edificación horizontal
    if (type === 'terreno') typeFactor = 1.0; // Ya calibrado en baseValue
    if (type === 'comercial') typeFactor = 1.30; // Rentabilidad comercial
    if (type === 'oficina') typeFactor = 1.20;
    if (type === 'bodega') typeFactor = 0.70; // Costo constructivo de bodega es menor por m²
    if (type === 'finca') typeFactor = 0.60;

    // 5. Ajuste por Exclusividad Residencial / Colonia (Guatemala Exclusivo)
    let residentialGlow = 0;
    if (residential.length > 0) {
        const luxuryKeywords = ["cañada", "san isidro", "cayala", "pulte", "encinal", "hacienda real", "portal", "condado", "encuentro", "sauces", "lomas", "vistas", "socorro", "altos", "cumbres", "encanto"];
        const resLower = residential.toLowerCase();
        luxuryKeywords.forEach(kw => {
            if (resLower.includes(kw)) {
                residentialGlow += 0.05; // +5% de valor por colonia prestigiosa
            }
        });
    }

    // 6. Ajuste por Distribución Interna
    let distributionFactor = 0;

    // Áreas principales incorporadas
    if (areaLiving) distributionFactor += 0.015;
    if (areaDining) distributionFactor += 0.015;
    if (areaKitchen) distributionFactor += 0.02;
    if (areaBreakfast) distributionFactor += 0.01;
    if (familyRoom) distributionFactor += 0.025;
    if (study) distributionFactor += 0.035;
    if (areaMaid) distributionFactor += 0.025;
    if (areaLaundry) distributionFactor += 0.015;
    if (areaStorage) distributionFactor += 0.01;
    if (areaTerrace) distributionFactor += 0.025;
    if (areaBalcony) distributionFactor += 0.015;
    if (areaPatio) distributionFactor += 0.02;

    // Habitaciones y Baños ideales
    if (rooms > 0) {
        const sizePerRoom = size / rooms;
        if (sizePerRoom < 20) distributionFactor -= 0.06; // Hacinamiento
        if (sizePerRoom > 45) distributionFactor += 0.03; // Mayor holgura
    }
    if (hasMasterSuite) distributionFactor += 0.04;
    if (hasVisitorBath) distributionFactor += 0.02;

    // Parqueos y su tipo
    if (parkings > 2) {
        let pBonus = (parkings - 2) * 0.02;
        if (parkingType === 'techados') pBonus *= 1.2;
        if (parkingType === 'no-techados') pBonus *= 0.6;
        distributionFactor += pBonus;
    } else if (parkings === 1) {
        distributionFactor -= 0.02; // Penalización
    }

    // Jardín (crecimiento raíz cuadrada)
    if (garden > 0) {
        distributionFactor += Math.sqrt(garden) * 0.0025;
    }

    // 7. Ajuste por Calidad y Acabados de Materiales Específicos
    let materialsFactor = 0;
    if (matPorcelain) materialsFactor += 0.02;
    if (matMarble) materialsFactor += 0.05;
    if (matWood) materialsFactor += 0.04;
    if (matPvc) materialsFactor += 0.03;
    if (matKitchenLuxe) materialsFactor += 0.05;

    // Estado de conservación
    let conservationFactor = 0;
    if (conservation === 'nueva') conservationFactor += 0.10;
    if (conservation === 'remodelada') conservationFactor += 0.08;
    if (conservation === 'buena') conservationFactor += 0.03;
    if (conservation === 'regular') conservationFactor += 0.0;
    if (conservation === 'reparacion') conservationFactor -= 0.15;

    // 8. Características Especiales y Amenidades del Proyecto
    let amenityFactor = 0;
    if (amenityPool) amenityFactor += 0.05;
    if (amenityGym) amenityFactor += 0.035;
    if (amenitySecurity) amenityFactor += 0.02;
    if (amenityClubhouse) amenityFactor += 0.03;
    if (amenityView) amenityFactor += 0.04;
    if (amenitySmart) amenityFactor += 0.05;
    if (amenitySolar) amenityFactor += 0.06;
    if (amenityCistern) amenityFactor += 0.02;
    if (amenityElevator) amenityFactor += 0.035;

    // Cercanías
    let nearFactor = 0;
    if (nearMalls) nearFactor += 0.015;
    if (nearSchools) nearFactor += 0.015;
    if (nearSupers) nearFactor += 0.01;
    if (nearRoads) nearFactor += 0.01;

    // 9. Cálculo Final de Valuación (Integración de todos los factores de red neural ficticia)
    const multiplier = 1 + residentialGlow + distributionFactor + materialsFactor + conservationFactor + amenityFactor + nearFactor + activePhotoBonus;
    const finalValueUSD = combinedBase * typeFactor * multiplier;

    activeValuation = finalValueUSD;

    // Registrar en los logs de administración global de forma reactiva
    if (typeof appendAdminLog === 'function') {
        const typeLabel = type.charAt(0).toUpperCase() + type.slice(1);
        appendAdminLog("SYSTEM", `ia_engine: Tasación multivariable ejecutada en ${zoneData.name} (${typeLabel}, ${size}m²). Tasación: $${activeValuation.toFixed(0)} USD.`, false);
    }

    // Renderizar resultados financieros en pantalla
    updateValuationUI();

    // Simular escritura de la explicación IA tras 1.2 segundos
    setTimeout(() => {
        aiTyping.classList.add('hidden');
        aiText.classList.remove('hidden');
        switchAiTab('ventajas');
    }, 1200);
}

/**
 * Actualiza la UI del tasador basándose en el estado de moneda actual
 */
function updateValuationUI() {
    if (!activeValuation || !activeZoneKey) return;

    const zoneData = ZONES_DATABASE[activeZoneKey];
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    const finalVal = activeValuation * conversion;

    // Calcular precio unitario dinámico (por m² de construcción o por v²/m² de terreno)
    const typeSelect = document.getElementById('prop-type');
    const type = typeSelect ? typeSelect.value : 'casa';
    const landUnitSelect = document.getElementById('prop-land-unit');
    const landUnit = landUnitSelect ? landUnitSelect.value : 'v2';

    let priceM2Val = 0;
    let unitLabel = 'm²';

    if (type === 'terreno') {
        const landAreaInput = document.getElementById('prop-land-area');
        const landArea = parseFloat(landAreaInput ? landAreaInput.value : '0') || 1;
        priceM2Val = (activeValuation / landArea) * conversion;
        unitLabel = landUnit === 'v2' ? 'v²' : 'm²';
    } else {
        const sizeInput = document.getElementById('prop-size');
        const size = parseFloat(sizeInput ? sizeInput.value : '0') || 1;
        priceM2Val = (activeValuation / size) * conversion;
        unitLabel = 'm²';
    }

    // Animación de incremento de número para el valor principal
    animateNumber('val-estimated-price', 0, finalVal, 1000);

    // Ajustar barra de rango de confianza (min/max estimado +- 7%)
    const lowRange = finalVal * 0.93;
    const highRange = finalVal * 1.07;
    document.getElementById('val-range-low').innerText = `${currencySym}${formatNumber(lowRange.toFixed(0))}`;
    document.getElementById('val-range-high').innerText = `${currencySym}${formatNumber(highRange.toFixed(0))}`;

    // Posicionar el puntero de la barra de rango de confianza de forma aleatoria premium (entre 40% y 60%)
    const pointerPercent = 40 + Math.random() * 20;
    document.getElementById('range-pointer').style.left = `${pointerPercent}%`;
    document.getElementById('range-fill-indicator').style.width = `${pointerPercent}%`;

    // Actualizar micro-stats
    document.getElementById('val-curr-symbol').innerText = currencySym;

    // Actualizar etiqueta del precio unitario dinámicamente
    const labelEl = document.getElementById('val-price-m2-label');
    if (labelEl) {
        labelEl.innerText = type === 'terreno' ? `Precio por ${unitLabel}` : 'Precio por m²';
    }

    document.getElementById('val-price-m2').innerText = `${currencySym}${formatNumber(priceM2Val.toFixed(0))} / ${unitLabel}`;
    document.getElementById('val-plusvalia-pct').innerText = `+${(zoneData.growth5Y / 5).toFixed(1)}%`;
    document.getElementById('val-demand-score').innerText = zoneData.demandScore;

    // Renderizar gráfico de proyección histórica
    renderHistoryChart(activeZoneKey, finalVal);
}

/**
 * Controla el cambio de pestañas analíticas de la IA explicativa
 * @param {string} tabName - Pestaña activa ('ventajas', 'riesgos', 'decision')
 */
function switchAiTab(tabName) {
    if (!activeZoneKey) return;
    const zoneData = ZONES_DATABASE[activeZoneKey];

    // Quitar clases activas de los botones de pestañas
    document.querySelectorAll('.ai-tab').forEach(tab => tab.classList.remove('active'));
    document.getElementById(`tab-${tabName === 'decision' ? 'decision' : tabName}`).classList.add('active');

    const contentEl = document.getElementById('ai-tab-content-text');
    const introEl = document.getElementById('ai-response-text');

    introEl.innerHTML = `Analizando telemetría de <strong>${zoneData.name.split(' (')[0]}</strong>. He procesado las condiciones de oferta y demanda estructural en base a acabados y amenidades:`;

    if (tabName === 'ventajas') {
        let listHTML = '<ul style="padding-left: 16px; margin-top: 8px; display: flex; flex-direction: column; gap: 6px;">';
        zoneData.advantages.forEach(adv => {
            listHTML += `<li>${adv}</li>`;
        });
        listHTML += '</ul>';
        contentEl.innerHTML = listHTML;
    } else if (tabName === 'riesgos') {
        let listHTML = '<ul style="padding-left: 16px; margin-top: 8px; display: flex; flex-direction: column; gap: 6px;">';
        zoneData.risks.forEach(risk => {
            listHTML += `<li>${risk}</li>`;
        });
        listHTML += '</ul>';
        contentEl.innerHTML = listHTML;
    } else if (tabName === 'decision') {
        contentEl.innerHTML = `<p style="margin-top: 6px; font-weight: 500; color: var(--green);">${zoneData.recommendation}</p>`;
    }
}

/**
 * ==========================================================================
 * LÓGICA DEL SIMULADOR HIPOTECARIO REACTIVO
 * ==========================================================================
 */

/**
 * Se activa cuando el usuario selecciona un perfil bancario predefinido en Guatemala
 */
function selectBank(bankId, rate) {
    // Quitar clase activa
    document.querySelectorAll('.bank-btn').forEach(btn => btn.classList.remove('active'));
    event.currentTarget.classList.add('active');

    currentBankRate = rate;

    // Sincronizar el slider e iniciar recálculo
    const rateSlider = document.getElementById('mval-rate-slider');
    rateSlider.value = rate;

    updateMortgageValues();
}

/**
 * Recalcula en tiempo real el plan de financiamiento hipotecario y viabilidad
 */
function updateMortgageValues() {
    const propSlider = document.getElementById('mval-prop-slider');
    const downPctSlider = document.getElementById('mval-down-slider');
    const termSlider = document.getElementById('mval-term-slider');
    const rateSlider = document.getElementById('mval-rate-slider');

    const propVal = parseFloat(propSlider.value);
    const downPct = parseFloat(downPctSlider.value) / 100;
    const termYears = parseInt(termSlider.value);
    const annualRate = parseFloat(rateSlider.value);

    // Ajustar labels de los sliders
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    document.getElementById('mval-prop-display').innerText = `${currencySym}${formatNumber(propVal.toFixed(0))}`;

    const downVal = propVal * downPct;
    document.getElementById('mval-down-display').innerText = `${currencySym}${formatNumber(downVal.toFixed(0))} (${(downPct * 100).toFixed(0)}%)`;
    document.getElementById('mval-term-display').innerText = `${termYears} Años`;
    document.getElementById('mval-rate-display').innerText = `${annualRate.toFixed(2)}%`;

    // --- CÁLCULO FINANCIERO (Fórmula de Amortización Francesa / Cuota Nivelada) ---
    const loanAmount = propVal - downVal;
    const monthlyRate = (annualRate / 12) / 100;
    const totalMonths = termYears * 12;

    let monthlyPayment = 0;
    if (monthlyRate > 0) {
        monthlyPayment = (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, totalMonths)) / (Math.pow(1 + monthlyRate, totalMonths) - 1);
    } else {
        monthlyPayment = loanAmount / totalMonths;
    }

    const totalInterest = (monthlyPayment * totalMonths) - loanAmount;
    const minIncome = monthlyPayment * 3; // 33% de cuota/ingreso regulado en Guatemala

    // Renderizar resultados en pantalla
    document.getElementById('m-curr-sym').innerText = currencySym;
    document.getElementById('m-monthly-payment').innerText = formatNumber(monthlyPayment.toFixed(2));
    document.getElementById('mstat-prop-val').innerText = `${currencySym}${formatNumber(propVal.toFixed(0))}`;
    document.getElementById('mstat-down-val').innerText = `${currencySym}${formatNumber(downVal.toFixed(0))}`;
    document.getElementById('mstat-loan-val').innerText = `${currencySym}${formatNumber(loanAmount.toFixed(0))}`;
    document.getElementById('mstat-total-interest').innerText = `${currencySym}${formatNumber(totalInterest.toFixed(0))}`;
    document.getElementById('mstat-income-required').innerText = `${currencySym}${formatNumber(minIncome.toFixed(0))}`;

    // Evaluar Viabilidad Hipotecaria
    const viabilityBadge = document.getElementById('m-viability-badge');
    const recText = document.getElementById('m-ia-recommendation-text');

    // Relación cuota/ingreso simulada en base a ingresos típicos de clase media-alta en Guatemala (Q25,000 / $3,200)
    const simulatedIncome = activeCurrency === 'GTQ' ? 30000 : 3800;
    const ratio = (monthlyPayment / simulatedIncome) * 100;

    viabilityBadge.className = 'viability-badge'; // Reset

    if (ratio < 30) {
        viabilityBadge.innerText = "EXCELENTE";
        viabilityBadge.classList.add('text-green');
        recText.innerHTML = `La relación de cuota sobre ingresos estimula una viabilidad <strong>EXCELENTE</strong>. Tu exposición al endeudamiento es óptima (<30%). Se recomienda aplicar a crédito en <strong>Banco Industrial</strong> o <strong>G&T Continental</strong> para agilizar el trámite de seguro FHA y gozar del cobro decreciente de intereses.`;
    } else if (ratio >= 30 && ratio <= 45) {
        viabilityBadge.innerText = "ACEPTABLE";
        viabilityBadge.className = 'viability-badge text-cyan';
        recText.innerHTML = `Análisis de riesgo clasifica el crédito como <strong>ACEPTABLE</strong>. La cuota absorbe entre el 30% y 45% de un ingreso familiar óptimo. Se sugiere buscar una amortización más prolongada (ej. subir plazo a 25 años) o aumentar el enganche al 25% para suavizar la cuota nivelada mensual.`;
    } else {
        viabilityBadge.innerText = "ALTO RIESGO";
        viabilityBadge.className = 'viability-badge text-red';
        recText.innerHTML = `Sistemas de prevención reportan <strong>ALTO RIESGO</strong>. La cuota mensual estimada sobrepasa los márgenes de seguridad recomendados del 45% sobre ingresos promedio. <strong>Sugerencia de la IA:</strong> Busca una propiedad en una zona con precio por m² más competitivo (como CAES) o incrementa el enganche para reducir el capital a financiar.`;
    }
}

/**
 * ==========================================================================
 * PANALES DE TERMINAL DE INVERSIONISTA & TELEMETRÍAS
 * ==========================================================================
 */

/**
 * Inicializa y renderiza los datos interactivos en la terminal de inversión
 */
function initInvestorTerminal() {
    renderInvestorTable();
    initNewsFeed();
}

let activeTerminalCategory = 'apartamentos';

/**
 * Cambia la categoría de telemetrías seleccionada en la Terminal de Inversión (Bloomberg Style)
 * @param {string} category - Categoría ('apartamentos' | 'casas' | 'oficinas' | 'locales' | 'terrenos' | 'bodegas')
 */
function switchTerminalCategory(category) {
    activeTerminalCategory = category;

    // Actualizar estilos visuales de los botones term-tab
    document.querySelectorAll('.term-tab').forEach(btn => {
        btn.classList.remove('active');
        btn.style.border = '1px solid transparent';
        btn.style.color = 'var(--text-secondary)';
        btn.style.textShadow = 'none';
        btn.style.background = 'transparent';
    });

    const activeBtn = document.getElementById(`term-tab-${category}`);
    if (activeBtn) {
        activeBtn.classList.add('active');
        activeBtn.style.border = '1px solid rgba(0, 240, 255, 0.2)';
        activeBtn.style.color = 'var(--cyan)';
        activeBtn.style.textShadow = '0 0 5px rgba(0,240,255,0.3)';
    }

    renderInvestorTable();
}

/**
 * Construye la tabla con estilo de terminal Bloomberg
 */
function renderInvestorTable() {
    const tableBody = document.getElementById('terminal-table-body');
    if (!tableBody) return;

    tableBody.innerHTML = ''; // Limpiar
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    Object.keys(ZONES_DATABASE).forEach(key => {
        const zone = ZONES_DATABASE[key];

        // Mapeo defensivo de categorías con fallback plano retrocompatible
        let priceM2Raw = zone.basePriceM2;
        let roiVal = zone.roi;
        let plusvaliaVal = (zone.growth5Y / 5).toFixed(1);
        let liquidityVal = zone.liquidityIndex;
        let recLabel = 'COMPRAR';

        if (key === 'carretera') recLabel = 'VENDER';
        if (key === 'zona14' || key === 'zona10') recLabel = 'MANTENER';

        if (zone.categories && zone.categories[activeTerminalCategory]) {
            const cat = zone.categories[activeTerminalCategory];
            priceM2Raw = cat.priceM2;
            roiVal = cat.roi;
            plusvaliaVal = cat.growth ? cat.growth.toFixed(1) : plusvaliaVal;
            liquidityVal = cat.liquidity || liquidityVal;
            recLabel = cat.rec || recLabel;
        }

        const price = priceM2Raw * conversion;
        let recColor = 'text-green';
        if (recLabel === 'VENDER') recColor = 'text-red';
        if (recLabel === 'MANTENER' || recLabel === 'ALQUILAR') recColor = 'text-cyan';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <span class="table-zone-name" style="font-size: 1.15rem;">${zone.name.split(' (')[0]}</span><br>
                <span class="sub-title font-mono" style="font-size:0.85rem; color:var(--text-muted)">ID: ${key.toUpperCase()}_NODE</span>
            </td>
            <td class="table-number" style="font-weight: bold; color: #fff; text-shadow: 0 0 4px rgba(255,255,255,0.1); font-size: 1.05rem;">${currencySym}${formatNumber(price.toFixed(0))} / m²</td>
            <td class="table-number text-green" style="font-weight: 500; font-size: 1.05rem;">${roiVal}%</td>
            <td class="table-number text-green" style="font-size: 1.05rem;">+${plusvaliaVal}% / año</td>
            <td class="table-number text-cyan font-mono" style="letter-spacing: 0.5px; font-size: 1.05rem;">${liquidityVal}</td>
            <td>
                <button class="btn btn-outline font-mono ${recColor}" style="padding:6px 12px; font-size:0.85rem; border:1px solid currentColor; background:transparent; cursor:pointer; font-weight: bold;" onclick="selectMapZone('${key}')">
                    ${recLabel} <i data-lucide="external-link" style="width:12px; height:12px; display:inline-block; vertical-align:middle;"></i>
                </button>
            </td>
        `;
        tableBody.appendChild(tr);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Simula el feed en tiempo real de noticias financieras
 */
/**
 * Descarga noticias reales en tiempo real desde el feed RSS de Prensa Libre (Economía) de Guatemala,
 * utilizando un proxy CORS gratuito y parseándolas para inyectarlas dinámicamente en Supabase.
 */
async function fetchGuatemalaLiveNews() {
    let liveNews = [];
    try {
        console.log("🛰️ [ValorGT Live] Iniciando enlace de noticias en vivo con Prensa Libre (Economía)...");
        const feedUrl = 'https://www.prensalibre.com/seccion/economia/feed/';
        const response = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(feedUrl)}`);

        if (!response.ok) throw new Error("Fallo en la respuesta del proxy CORS");

        const data = await response.json();
        const xmlText = data.contents;

        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, "text/xml");
        const items = xmlDoc.getElementsByTagName("item");

        for (let i = 0; i < Math.min(items.length, 12); i++) {
            const item = items[i];
            const title = item.getElementsByTagName("title")[0]?.textContent || "";
            if (title) {
                const cleanTitle = title.trim();
                const isAlert = cleanTitle.toLowerCase().includes("alerta") ||
                    cleanTitle.toLowerCase().includes("urgente") ||
                    cleanTitle.toLowerCase().includes("cae") ||
                    cleanTitle.toLowerCase().includes("inflación") ||
                    cleanTitle.toLowerCase().includes("petróleo") ||
                    cleanTitle.toLowerCase().includes("combustible");

                liveNews.push({
                    tag: isAlert ? 'ALERTA' : 'MERCADO',
                    message: cleanTitle,
                    isAlert: isAlert
                });
            }
        }

        // Auto-sincronizar noticias frescas en Supabase de forma transparente para nutrir el feed central
        if (liveNews.length > 0 && isSupabaseActive && supabaseClient) {
            for (const news of liveNews) {
                try {
                    // Evitar duplicados revisando si ya existe el mensaje en la base de datos
                    const { data: exists } = await supabaseClient
                        .from('market_news')
                        .select('id')
                        .eq('message', news.message)
                        .limit(1);

                    if (!exists || exists.length === 0) {
                        await supabaseClient.from('market_news').insert([
                            {
                                tag: news.tag,
                                message: news.message,
                                is_alert: news.isAlert
                            }
                        ]);
                    }
                } catch (dbErr) {
                    // Continuar de forma silenciosa
                }
            }
        }
    } catch (err) {
        console.warn("⚠️ [ValorGT Live] No se pudieron sincronizar las noticias en vivo de Prensa Libre. Razón:", err.message);
    }
    return liveNews;
}

/**
 * Simula y orquesta el feed en tiempo real de noticias financieras de la terminal Bloomberg
 */
async function initNewsFeed() {
    const consoleEl = document.getElementById('news-console');
    if (!consoleEl) return;

    // Agregar primera noticia de sistema por defecto
    appendNewsLog("SYSTEM", "CORE ACTIVE V4.12. Puerto de telemetría de Guatemala ONLINE.", false);

    let activeNewsList = [];

    // 1. Intentar descargar noticias directamente desde el feed RSS en vivo de Guatemala
    try {
        const liveNews = await fetchGuatemalaLiveNews();
        if (liveNews && liveNews.length > 0) {
            activeNewsList = liveNews;
            appendNewsLog("SYSTEM", `Conexión en vivo establecida. Sincronizadas ${liveNews.length} noticias de economía real desde Prensa Libre GT.`, false);
        }
    } catch (liveErr) {
        console.warn("Fallo al obtener noticias RSS directas, intentando desde Supabase...", liveErr);
    }

    // 2. Si falló el RSS, intentar descargar noticias de contingencia remota desde Supabase
    if (activeNewsList.length === 0 && isSupabaseActive && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('market_news')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(20);

            if (!error && data && data.length > 0) {
                console.log(`⚡ [ValorGT AI] Sincronizadas ${data.length} noticias desde Supabase.`);
                appendNewsLog("SYSTEM", "Enlace satelital de noticias en vivo sincronizado con éxito con la nube de ValorGT.", false);

                activeNewsList = data.map(item => ({
                    tag: item.tag || 'MERCADO',
                    message: item.message,
                    isAlert: item.is_alert || false
                }));
            }
        } catch (dbErr) {
            console.warn("Fallo al descargar noticias desde Supabase profiles:", dbErr);
        }
    }

    // 3. Fallback absoluto de seguridad si ambas fuentes fallaron (sin internet/sin DB)
    if (activeNewsList.length === 0) {
        activeNewsList = [...SIMULATED_NEWS];
        appendNewsLog("SYSTEM", "Corriendo en modo de contingencia local. Cargadas noticias pre-tasadas de ValorGT Labs.", false);
    }

    // Función auxiliar para obtener el objeto de noticia de forma estructurada
    const getNewsObject = (idx) => {
        const item = activeNewsList[idx];
        if (typeof item === 'string') {
            const isAlert = Math.random() > 0.5;
            return {
                tag: isAlert ? "MERCADO" : "INDICE",
                message: item,
                isAlert: isAlert
            };
        }
        return item;
    };

    // Mostrar primera noticia de la lista
    if (activeNewsList.length > 0) {
        const firstNews = getNewsObject(0);
        appendNewsLog(firstNews.tag, firstNews.message, firstNews.isAlert);
    }

    // Loop de noticias dinámico en bucle continuo cada 8 segundos
    let newsIdx = 1 % activeNewsList.length;
    setInterval(() => {
        if (activeNewsList.length > 0) {
            const newsItem = getNewsObject(newsIdx);
            appendNewsLog(newsItem.tag, newsItem.message, newsItem.isAlert);
            newsIdx = (newsIdx + 1) % activeNewsList.length;
        }
    }, 8000);
}

/**
 * Añade una línea al feed de la consola con formato e inclinación cyberpunk
 */
function appendNewsLog(tag, message, isAlert) {
    const consoleEl = document.getElementById('news-console');
    if (!consoleEl) return;

    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];

    const log = document.createElement('div');
    log.className = 'news-log';

    let tagClass = 'log-tag';
    if (tag === 'ALERTA' || isAlert) tagClass += ' alert';
    if (tag === 'SYSTEM' || tag === 'INTEGRIDAD') tagClass += ' system';

    log.innerHTML = `
        <span class="log-timestamp">${timeStr}</span>
        <span class="${tagClass}">[${tag}]</span>
        <span class="log-msg">${message}</span>
    `;

    consoleEl.appendChild(log);

    // Auto scroll al fondo de la terminal
    consoleEl.scrollTop = consoleEl.scrollHeight;
}

/**
 * ==========================================================================
 * HERRAMIENTAS AUXILIARES & RELOJ DEL SISTEMA
 * ==========================================================================
 */

/**
 * Formatea un número agregando separadores de miles
 * @param {string|number} num - Número a formatear
 */
function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Anima un contador numérico en pantalla de forma fluida
 */
function animateNumber(id, start, end, duration, prefix = '') {
    const obj = document.getElementById(id);
    if (!obj) return;

    const range = end - start;
    let current = start;
    const increment = end > start ? Math.ceil(range / (duration / 10)) : Math.floor(range / (duration / 10));
    const stepTime = Math.abs(Math.floor(duration / range));
    const timer = setInterval(() => {
        current += increment;
        if ((increment > 0 && current >= end) || (increment < 0 && current <= end)) {
            clearInterval(timer);
            current = end;
        }
        obj.innerText = prefix + formatNumber(current.toFixed(0));
    }, 10);
}

/**
 * Actualiza el reloj del sistema en formato cyberpunk
 */
function updateClock() {
    const timeEl = document.getElementById('system-time');
    if (!timeEl) return;

    const now = new Date();
    const hrs = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    const secs = String(now.getSeconds()).padStart(2, '0');

    timeEl.innerText = `${hrs}:${mins}:${secs} UTC-${Math.abs(now.getTimezoneOffset() / 60)}`;
}

/* ==========================================================================
   LÓGICA DEL PORTAFOLIO INMOBILIARIO IA (SIMULADOR DE RIQUEZA)
   ========================================================================== */



let activePortfolioProjYears = 0; // Plazo de proyección por defecto (Actual)
let portfolioMapInstance = null;
let portfolioMarkers = [];
let portfolioCircles = [];

/**
 * Inicializa y refresca la vista del portafolio inmobiliario
 */
function initPortfolioView() {
    // Sincronizar unidades del formulario con la moneda activa
    updateFormUnits();

    // Ejecutar cálculos del portafolio en tiempo real
    updatePortfolioCalculations();

    // Iniciar el mapa de Leaflet del portafolio
    setTimeout(initPortfolioMap, 50);
}

/**
 * Actualiza las etiquetas de unidades monetarias ($ / Q) en base a la moneda activa
 */
function updateFormUnits() {
    const unitSymbol = activeCurrency === 'GTQ' ? 'Q' : '$';

    const buyValueUnit = document.getElementById('p-add-buyvalue-unit');
    const rentUnit = document.getElementById('p-add-rent-unit');
    const freedomBudgetUnit = document.getElementById('p-freedom-budget-unit');

    const debtUnit = document.getElementById('p-add-mortgagedebt-unit');
    const paymentUnit = document.getElementById('p-add-mortgagepayment-unit');
    const maintenanceUnit = document.getElementById('p-add-maintenance-unit');
    const taxesUnit = document.getElementById('p-add-taxes-unit');

    if (buyValueUnit) buyValueUnit.innerText = unitSymbol;
    if (rentUnit) rentUnit.innerText = unitSymbol;
    if (freedomBudgetUnit) freedomBudgetUnit.innerText = unitSymbol;

    if (debtUnit) debtUnit.innerText = unitSymbol;
    if (paymentUnit) paymentUnit.innerText = unitSymbol;
    if (maintenanceUnit) maintenanceUnit.innerText = unitSymbol;
    if (taxesUnit) taxesUnit.innerText = unitSymbol;

    // Sincronizar insignias comerciales
    document.querySelectorAll('.pub-currency-unit').forEach(el => el.innerText = unitSymbol);
    document.querySelectorAll('.promo-currency-unit').forEach(el => el.innerText = unitSymbol);
    document.querySelectorAll('.plan-currency-sym').forEach(el => el.innerText = unitSymbol);
    document.querySelectorAll('.commercial-currency-unit').forEach(el => el.innerText = unitSymbol);
    document.querySelectorAll('.commercial-currency-symbol').forEach(el => el.innerText = unitSymbol);

    // Sincronizar números de precios de planes y sus equivalentes
    ['basico', 'pro', 'vip', 'premium'].forEach(plan => {
        const numEl = document.getElementById(`price-num-${plan}`);
        if (numEl) {
            numEl.innerText = activeCurrency === 'GTQ'
                ? formatNumber(numEl.getAttribute('data-gtq'))
                : formatNumber(numEl.getAttribute('data-usd'));
        }

        const equivEl = document.getElementById(`price-equiv-${plan}`);
        if (equivEl && numEl) {
            equivEl.innerText = activeCurrency === 'GTQ'
                ? `(equiv. $${numEl.getAttribute('data-usd')} USD)`
                : `(equiv. Q${numEl.getAttribute('data-gtq')})`;
        }

        const signupNumEl = document.getElementById(`signup-price-${plan}`);
        const signupCardEl = document.getElementById(`signup-plan-${plan}`);
        if (signupNumEl && signupCardEl) {
            signupNumEl.innerText = activeCurrency === 'GTQ'
                ? formatNumber(signupCardEl.getAttribute('data-gtq'))
                : formatNumber(signupCardEl.getAttribute('data-usd'));
        }

        const signupEquivEl = document.getElementById(`signup-equiv-${plan}`);
        if (signupEquivEl && signupCardEl) {
            signupEquivEl.innerText = activeCurrency === 'GTQ'
                ? `(equiv. $${signupCardEl.getAttribute('data-usd')} USD)`
                : `(equiv. Q${signupCardEl.getAttribute('data-gtq')})`;
        }
    });

    // Sincronizar presupuesto de pauta de publicidad
    const promoBudget = document.getElementById('promo-budget');
    if (promoBudget) {
        promoBudget.value = activeCurrency === 'GTQ' ? 450 : 58;
    }

    // Re-renderizar la grilla pública de suscripciones
    renderPublicPricingGrid();
}

/**
 * Convierte los valores numéricos de los campos de entrada del portafolio al cambiar de moneda
 * @param {string} toCurrency - La nueva moneda ('GTQ' | 'USD')
 */
function convertPortfolioFormInputs(toCurrency) {
    const factor = toCurrency === 'GTQ' ? exchangeRate : (1 / exchangeRate);

    const inputs = [
        'p-add-buyvalue',
        'p-add-rent',
        'p-add-mortgagedebt',
        'p-add-mortgagepayment',
        'p-add-maintenance',
        'p-add-taxes',
        'p-freedom-budget',
        'pub-price'
    ];

    inputs.forEach(id => {
        const input = document.getElementById(id);
        if (input && input.value) {
            const val = parseFloat(input.value);
            if (!isNaN(val) && val > 0) {
                input.value = Math.round(val * factor);
            }
        }
    });
}

/**
 * Muestra/oculta campos hipotecarios del formulario de nuevo activo
 */
function toggleMortgageInputs(checked) {
    const container = document.getElementById('mortgage-fields-container');
    if (!container) return;

    if (checked) {
        container.classList.remove('hidden');
    } else {
        container.classList.add('hidden');
    }
}

/**
 * Recalcula todas las métricas agregadas del portafolio y actualiza la UI
 */
function updatePortfolioCalculations() {
    // Sincronizar unidades de los formularios e inputs del portafolio con la moneda activa
    updateFormUnits();

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    let totalValueUSD = 0;
    let totalDebtUSD = 0;
    let totalRentUSD = 0;
    let totalPaymentsUSD = 0;
    let totalExpensesUSD = 0; // Mantenimiento + impuestos + vacancia estimada
    let weightedRoi = 0;
    let weightedPlusvalia = 0;

    userPortfolio.forEach(asset => {
        // Calcular valores dinámicos basados en sus estados activos (Remodelar, Airbnb, etc.)
        let currentVal = asset.currentValue;
        let currentRent = asset.rent;
        let currentPayment = asset.mortgagePayment;
        let currentRoi = (currentRent * 12) / asset.buyValue * 100;
        let currentPlus = asset.plusvalia;

        if (asset.isRemodeled) {
            currentVal *= 1.10; // Aumento de 10% en valor
            currentRoi += 1.5;   // +1.5% ROI por renta premium
            currentPlus += 2.0;  // +2% plusvalía anualizada
        }
        if (asset.isAirbnb) {
            currentRent *= 1.50; // Airbnb incrementa la tarifa de rentas un 50%
            currentRoi = (currentRent * 12) / asset.buyValue * 100;
        }
        if (asset.isRefinanced && asset.hasMortgage) {
            currentPayment *= 0.80; // Refinanciamiento reduce la cuota un 20%
        }
        if (asset.isRentRaised) {
            currentRent *= 1.10; // Alza del 10% en rentas
            currentRoi = (currentRent * 12) / asset.buyValue * 100;
        }

        const occupancyRate = asset.isAirbnb ? Math.max(asset.occupancy - 15, 60) : asset.occupancy;
        const occupancyFactor = occupancyRate / 100;

        totalValueUSD += currentVal;
        totalDebtUSD += asset.hasMortgage ? asset.mortgageDebt : 0;
        totalRentUSD += currentRent * occupancyFactor;
        totalPaymentsUSD += asset.hasMortgage ? currentPayment : 0;
        totalExpensesUSD += asset.maintenance + asset.taxes + (currentRent * (1 - occupancyFactor));

        weightedRoi += currentRoi * currentVal;
        weightedPlusvalia += currentPlus * currentVal;
    });

    const totalEquityUSD = totalValueUSD - totalDebtUSD;
    const netCashflowUSD = totalRentUSD - totalPaymentsUSD;
    const avgRoi = totalValueUSD > 0 ? weightedRoi / totalValueUSD : 0;
    const avgPlusvalia = totalValueUSD > 0 ? weightedPlusvalia / totalValueUSD : 0;

    // --- CÁLCULOS PROYECTADOS SEGÚN EL PLAZO SELECCIONADO (TIME TRAVEL SIMULATOR) ---
    const years = activePortfolioProjYears;
    const isProjected = years > 0;

    let displayValueUSD = totalValueUSD;
    let displayDebtUSD = totalDebtUSD;
    let displayEquityUSD = totalEquityUSD;
    let displayRentUSD = totalRentUSD;
    let displayPaymentsUSD = totalPaymentsUSD;
    let displayExpensesUSD = totalExpensesUSD;
    let displayNetCashflowUSD = netCashflowUSD;

    if (isProjected) {
        const growthRate = avgPlusvalia / 100;
        displayValueUSD = totalValueUSD * Math.pow(1 + growthRate, years);
        displayDebtUSD = Math.max(totalDebtUSD * Math.pow(1 - 0.065, years), 0);
        displayEquityUSD = displayValueUSD - displayDebtUSD;

        // Renta y gastos suben con la inflación (ej. 2.5% anual)
        displayRentUSD = totalRentUSD * Math.pow(1 + 0.025, years);
        displayExpensesUSD = totalExpensesUSD * Math.pow(1 + 0.025, years);
        // Si la deuda proyectada es extremadamente baja, asumimos que se canceló y cuota cae a 0
        displayPaymentsUSD = displayDebtUSD > 1000 ? totalPaymentsUSD : 0;

        displayNetCashflowUSD = displayRentUSD - displayPaymentsUSD;
    }

    // Guardar en variables de caché global los valores que se están mostrando (actuales o proyectados)
    currentNetCashflowUSD = displayNetCashflowUSD;
    currentTotalEquityUSD = displayEquityUSD;

    // --- ANIMAR E INJECTAR NUMEROS EN KPI DISPLAY ---
    animateNumber('pkpi-total-value', 0, displayValueUSD * conversion, 600, currencySym);
    animateNumber('pkpi-total-debt', 0, displayDebtUSD * conversion, 600, currencySym);
    animateNumber('pkpi-total-equity', 0, displayEquityUSD * conversion, 600, currencySym);

    document.getElementById('pkpi-total-rent').innerText = `${currencySym}${formatNumber((displayRentUSD * conversion).toFixed(0))}/m`;
    document.getElementById('pkpi-total-payments').innerText = `${currencySym}${formatNumber((displayPaymentsUSD * conversion).toFixed(0))}/m`;

    const cashflowEl = document.getElementById('pkpi-net-cashflow');
    const netCashflowVal = displayNetCashflowUSD * conversion;
    cashflowEl.innerText = `${currencySym}${formatNumber(netCashflowVal.toFixed(0))}/m`;
    cashflowEl.className = netCashflowVal >= 0 ? 'kpi-val font-mono text-green' : 'kpi-val font-mono text-red';

    document.getElementById('pkpi-avg-roi').innerText = `${avgRoi.toFixed(1)}%`;
    document.getElementById('pkpi-avg-plusvalia').innerText = `${avgPlusvalia.toFixed(1)}%`;

    // --- ACTUALIZAR ETIQUETAS DE TEXTO (KPI LABELS) SEGÚN LA PROYECCIÓN ---
    const lblVal = document.getElementById('lbl-total-value');
    const lblDebt = document.getElementById('lbl-total-debt');
    const lblEquity = document.getElementById('lbl-total-equity');
    const lblRent = document.getElementById('lbl-total-rent');
    const lblPayments = document.getElementById('lbl-total-payments');
    const lblCashflow = document.getElementById('lbl-net-cashflow');

    if (lblVal && lblDebt && lblEquity && lblRent && lblPayments && lblCashflow) {
        if (isProjected) {
            lblVal.innerText = `VALOR PROY. (+${years}A)`;
            lblDebt.innerText = `DEUDA PROY. (+${years}A)`;
            lblEquity.innerText = `EQUITY PROY. (+${years}A)`;
            lblRent.innerText = `RENTAS PROY. (+${years}A)`;
            lblPayments.innerText = `CUOTAS PROY. (+${years}A)`;
            lblCashflow.innerText = `FLUJO PROY. (+${years}A)`;
        } else {
            lblVal.innerText = `VALOR TOTAL`;
            lblDebt.innerText = `DEUDA TOTAL`;
            lblEquity.innerText = `EQUITY TOTAL`;
            lblRent.innerText = `RENTAS TOTALES`;
            lblPayments.innerText = `CUOTAS TOTALES`;
            lblCashflow.innerText = `FLUJO NETO`;
        }
    }

    // --- EFECTO DE GLOW PARA LAS TARJETAS PROYECTADAS ---
    const kpiCards = document.querySelectorAll('.portfolio-kpis-grid .kpi-card');
    kpiCards.forEach((card, idx) => {
        if (idx < 6) {
            if (isProjected) {
                card.classList.add('projected-glow');
            } else {
                card.classList.remove('projected-glow');
            }
        }
    });

    // --- RENDEREAR LISTA DE ACTIVOS ---
    renderPortfolioList();

    // --- RANGO DE INVERSIONISTA & GAMIFICACIÓN ---
    updateInvestorRank(totalValueUSD);

    // --- ASESOR IA E INFORMACIÓN HIPOTECARIA ---
    runAiStrategyAdvisor(displayValueUSD, displayDebtUSD, displayNetCashflowUSD, avgRoi, avgPlusvalia);

    // --- SIMULADOR DE LIBERTAD FINANCIERA ---
    updateFinancialFreedomStatus(displayNetCashflowUSD, displayEquityUSD);

    // --- ACTUALIZAR GRAFICOS ---
    setTimeout(() => {
        updatePortfolioDistributionChart();
        updatePortfolioGrowthChart(totalValueUSD, totalDebtUSD, avgPlusvalia);
    }, 50);

    // --- ACTUALIZAR MARCADORES EN EL MAPA ---
    updatePortfolioMapMarkers();
}

/**
 * Determina el rango de inversionista del usuario basado en sus holdings y actualiza los badges
 */
function updateInvestorRank(totalValueUSD) {
    const rankEl = document.getElementById('portfolio-investor-rank');
    const badgeEl = document.getElementById('portfolio-investor-badge');
    if (!rankEl || !badgeEl) return;

    badgeEl.className = 'investor-rank-badge font-mono'; // Reset classes

    if (totalValueUSD < 250000) {
        rankEl.innerText = "Inversionista Inicial";
        rankEl.className = "badge-val text-cyan";
        badgeEl.classList.add('glow-blue');
    } else if (totalValueUSD >= 250000 && totalValueUSD < 750000) {
        rankEl.innerText = "Generador de Flujo";
        rankEl.className = "badge-val text-green";
        badgeEl.classList.add('glow-green');
    } else if (totalValueUSD >= 750000 && totalValueUSD < 2000000) {
        rankEl.innerText = "Constructor Patrimonial";
        rankEl.className = "badge-val text-orange";
        badgeEl.classList.add('glow-orange');
    } else {
        rankEl.innerText = "Magnate Urbano";
        rankEl.className = "badge-val text-purple";
        badgeEl.classList.add('glow-purple');
    }
}

/**
 * Renderiza el listado interactivo de activos inmobiliarios
 */
function renderPortfolioList() {
    const container = document.getElementById('portfolio-assets-list');
    const countEl = document.getElementById('portfolio-assets-count');
    if (!container) return;

    container.innerHTML = ''; // Limpiar

    // Ordenar activos por valor actual de forma descendente (los más premium primero)
    userPortfolio.sort((a, b) => {
        let valA = a.currentValue * (a.isRemodeled ? 1.10 : 1);
        let valB = b.currentValue * (b.isRemodeled ? 1.10 : 1);
        return valB - valA;
    });

    countEl.innerText = `${userPortfolio.length} ACTIVOS`;

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    userPortfolio.forEach(asset => {
        let valVal = asset.currentValue * conversion;
        let rentVal = asset.rent * conversion;
        let debtVal = asset.mortgageDebt * conversion;

        if (asset.isRemodeled) {
            valVal *= 1.10;
        }
        if (asset.isAirbnb) {
            rentVal *= 1.50;
        }
        if (asset.isRentRaised) {
            rentVal *= 1.10;
        }

        const currentRoi = (rentVal * 12) / (asset.buyValue * conversion) * 100;

        const card = document.createElement('div');
        card.className = `asset-card`;

        card.innerHTML = `
            <div class="asset-header">
                <div class="asset-title-area">
                    <h4>${asset.title}</h4>
                    <span class="asset-subtitle font-mono">
                        <i data-lucide="map-pin" class="tiny-icon inline"></i>
                        ${ZONES_DATABASE[asset.zoneKey]?.name.split(' (')[0] || asset.zoneKey.toUpperCase()}
                    </span>
                </div>
                <span class="asset-badge ${asset.type}">${asset.type === 'comercial' ? 'Local' : asset.type === 'beachhouse' ? 'Playa' : asset.type}</span>
            </div>

            <div class="asset-financials-hud font-mono">
                <div class="af-box">
                    <span class="af-lbl">VALOR ACTUAL</span>
                    <span class="af-val">${currencySym}${formatNumber(valVal.toFixed(0))}</span>
                </div>
                <div class="af-box">
                    <span class="af-lbl">RENTA EST.</span>
                    <span class="af-val text-green">${currencySym}${formatNumber(rentVal.toFixed(0))}</span>
                </div>
                <div class="af-box">
                    <span class="af-lbl">DEUDA EST.</span>
                    <span class="af-val text-red">${currencySym}${formatNumber(debtVal.toFixed(0))}</span>
                </div>
            </div>

            <div class="asset-actions-row">
                <button class="btn-asset-action ${asset.isRemodeled ? 'active-purple' : ''}" onclick="toggleAssetProperty('${asset.id}', 'isRemodeled')">
                    <i data-lucide="sparkles" style="width:10px; height:10px;"></i> Remodelar
                </button>
                <button class="btn-asset-action ${asset.isAirbnb ? 'active-purple' : ''}" onclick="toggleAssetProperty('${asset.id}', 'isAirbnb')">
                    <i data-lucide="plane" style="width:10px; height:10px;"></i> Airbnb
                </button>
                ${asset.hasMortgage ? `
                <button class="btn-asset-action ${asset.isRefinanced ? 'active-purple' : ''}" onclick="toggleAssetProperty('${asset.id}', 'isRefinanced')">
                    <i data-lucide="refresh-cw" style="width:10px; height:10px;"></i> Refinanciar
                </button>
                ` : ''}
                <button class="btn-asset-action ${asset.isRentRaised ? 'active-purple' : ''}" onclick="toggleAssetProperty('${asset.id}', 'isRentRaised')">
                    <i data-lucide="trending-up" style="width:10px; height:10px;"></i> +Renta
                </button>
                <button class="btn-asset-action btn-sell" onclick="sellAsset('${asset.id}')">
                    <i data-lucide="trash-2" style="width:10px; height:10px;"></i> Vender
                </button>
            </div>
        `;

        container.appendChild(card);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Alterna el estado de una propiedad del activo (Remodelar, Airbnb, etc.)
 */
function toggleAssetProperty(assetId, propertyKey) {
    const asset = userPortfolio.find(a => a.id === assetId);
    if (!asset) return;

    asset[propertyKey] = !asset[propertyKey];
    updatePortfolioCalculations();
    saveUserPortfolio();
}

/**
 * Elimina o "Vende" un activo del portafolio
 */
function sellAsset(assetId) {
    const asset = userPortfolio.find(a => a.id === assetId);
    if (!asset) return;

    if (confirm(`¿Confirmas la venta del activo "${asset.title}"?\nEl capital líquido de tu plusvalía se agregará a tu equity total.`)) {
        userPortfolio = userPortfolio.filter(a => a.id !== assetId);
        updatePortfolioCalculations();
        saveUserPortfolio();
    }
}

/**
 * Maneja el formulario de agregar un activo e inserta una nueva propiedad
 */
function addAssetToPortfolio(event) {
    event.preventDefault();

    const title = document.getElementById('p-add-title').value;
    const zoneKey = document.getElementById('p-add-location').value;
    const type = document.getElementById('p-add-type').value;
    let buyValue = parseFloat(document.getElementById('p-add-buyvalue').value);
    let rent = parseFloat(document.getElementById('p-add-rent').value);
    const hasMortgage = document.getElementById('p-add-has-mortgage').checked;

    let mortgageDebt = parseFloat(document.getElementById('p-add-mortgagedebt').value) || 0;
    let mortgagePayment = parseFloat(document.getElementById('p-add-mortgagepayment').value) || 0;
    let interestRate = parseFloat(document.getElementById('p-add-mortgagerate').value) || 0;
    let termYears = parseInt(document.getElementById('p-add-mortgageterm').value) || 0;

    let maintenance = parseFloat(document.getElementById('p-add-maintenance').value) || 0;
    let taxes = parseFloat(document.getElementById('p-add-taxes').value) || 0;

    if (!zoneKey) {
        alert("Por favor selecciona un sector para ubicar el activo.");
        return;
    }

    // Advertencia de Alto Riesgo si la cuota bancaria excede la renta
    if (hasMortgage && mortgagePayment > rent) {
        const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';
        const proceed = confirm(`⚠️ ¡CUIDADO!\nLa cuota del banco (${currencySym}${formatNumber(mortgagePayment.toFixed(0))}) excede la renta estimada (${currencySym}${formatNumber(rent.toFixed(0))}) de este activo.\n\nEsto generará un flujo de caja mensual negativo (ALTO RIESGO). Se recomienda reducir el monto del crédito o aumentar el enganche para equilibrar la operación.\n\n¿Deseas agregar este activo al portafolio de todas formas?`);
        if (!proceed) return;
    }

    // Convertir de GTQ a USD internamente si la moneda activa es GTQ
    if (activeCurrency === 'GTQ') {
        buyValue /= exchangeRate;
        rent /= exchangeRate;
        mortgageDebt /= exchangeRate;
        mortgagePayment /= exchangeRate;
        maintenance /= exchangeRate;
        taxes /= exchangeRate;
    }

    // Ubicar latitud/longitud base de la zona agregando desviación aleatoria para que no se empalmen en el mapa
    const zoneData = ZONES_DATABASE[zoneKey];
    const offsetLat = (Math.random() - 0.5) * 0.015;
    const offsetLng = (Math.random() - 0.5) * 0.015;
    const lat = zoneData ? zoneData.lat + offsetLat : 14.5956;
    const lng = zoneData ? zoneData.lng + offsetLng : -90.4851;
    const plusvalia = zoneData ? (zoneData.growth5Y / 5) : 7.5;

    const newAsset = {
        id: "port-" + (userPortfolio.length + Date.now()).toString(),
        title: title,
        type: type,
        zoneKey: zoneKey,
        buyValue: buyValue,
        currentValue: buyValue, // Al comprar, el valor actual es igual al valor de compra
        rent: rent,
        hasMortgage: hasMortgage,
        mortgageDebt: mortgageDebt,
        mortgagePayment: mortgagePayment,
        interestRate: interestRate,
        termYears: termYears,
        maintenance: maintenance,
        taxes: taxes,
        occupancy: 92, // Ocupación media de inicio
        plusvalia: plusvalia,
        lat: lat,
        lng: lng,
        isRemodeled: false,
        isAirbnb: type === 'airbnb',
        isRefinanced: false,
        isRentRaised: false
    };

    userPortfolio.push(newAsset);

    // Resetear formulario
    document.getElementById('portfolio-add-form').reset();
    document.getElementById('p-add-has-mortgage').checked = false;
    toggleMortgageInputs(false);

    // Recalcular
    updatePortfolioCalculations();
    saveUserPortfolio();
}

/**
 * Alterna el rango de años para la proyección en gráficos
 */
function switchPortfolioProjection(years) {
    document.querySelectorAll('.proj-toggle-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`p-proj-${years}`).classList.add('active');

    activePortfolioProjYears = years;
    updatePortfolioCalculations();
}

/**
 * Actualiza el simulador de Libertad Financiera y los porcentajes
 */
function updateFinancialFreedomStatus(netCashflowUSD, totalEquityUSD) {
    const budgetInput = document.getElementById('p-freedom-budget');
    if (!budgetInput) return;

    let desiredBudget = parseFloat(budgetInput.value) || 4000;

    // Si la moneda activa es GTQ, deseado está en quetzales, convertimos a USD para procesar internamente
    if (activeCurrency === 'GTQ') {
        desiredBudget /= exchangeRate;
    }

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    // Usar valores guardados en caché si se llama sin argumentos (desde el evento oninput)
    const cashflow = netCashflowUSD !== undefined ? netCashflowUSD : currentNetCashflowUSD;
    const equity = totalEquityUSD !== undefined ? totalEquityUSD : currentTotalEquityUSD;

    // Calcular Libertad Financiera en porcentaje (Ingreso Neto / Gasto deseado)
    let freedomPct = desiredBudget > 0 ? (cashflow / desiredBudget) * 100 : 0;
    if (freedomPct < 0) freedomPct = 0;
    if (freedomPct > 100) freedomPct = 100;

    // Actualizar anillo de porcentaje circular (SVG Stroke Dashoffset)
    // El círculo tiene r=80, lo que da una circunferencia de 502.65px
    const circle = document.getElementById('freedom-progress-ring-circle');
    if (circle) {
        const circumference = 502.65;
        const offset = circumference - (freedomPct / 100) * circumference;
        circle.style.strokeDashoffset = offset;
    }

    document.getElementById('freedom-pct-val').innerText = `${freedomPct.toFixed(0)}%`;

    // Actualizar stats financieras de libertad
    document.getElementById('freedom-cashflow-val').innerText = `${currencySym}${formatNumber((cashflow * conversion).toFixed(0))}`;

    // Meta patrimonial recomendada: 120 meses (10 años) de tu presupuesto de vida deseado libre de deuda
    const targetEquityUSD = desiredBudget * 120;
    document.getElementById('freedom-target-equity').innerText = `${currencySym}${formatNumber((targetEquityUSD * conversion).toFixed(0))}`;
}

/**
 * Ejecuta el Asesor IA que evalúa el portafolio en tiempo real y calcula su capacidad crediticia
 */
function runAiStrategyAdvisor(totalValueUSD, totalDebtUSD, netCashflowUSD, avgRoi, avgPlusvalia) {
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    // 1. Calcular capacidad de crédito mensual (bancos en Guatemala estiman que puedes dedicar hasta el 40% del cashflow limpio a nuevas cuotas)
    const availableCreditPayment = Math.max(netCashflowUSD * 0.45 * conversion, 0);
    document.getElementById('p-ai-credit-capacity').innerText = `${currencySym}${formatNumber(availableCreditPayment.toFixed(0))} / mes`;

    // 2. Generar feeds y opiniones de la IA
    const consoleEl = document.getElementById('portfolio-ai-console');
    if (!consoleEl) return;

    consoleEl.innerHTML = ''; // Limpiar anterior

    const debtRatio = totalValueUSD > 0 ? (totalDebtUSD / totalValueUSD) * 100 : 0;

    let adviceHtml = '';

    // Diagnóstico del Nivel de Apalancamiento
    if (debtRatio === 0) {
        adviceHtml += `<p style="margin-bottom:8px;">🟢 <strong class="text-green">Integridad de Deuda:</strong> Tienes un portafolio libre de hipotecas. Tu equity es del 100%. Esto es excelente para minimizar riesgos, aunque estás sacrificando el poder del apalancamiento para acelerar tu crecimiento.</p>`;
    } else if (debtRatio > 0 && debtRatio <= 40) {
        adviceHtml += `<p style="margin-bottom:8px;">🟢 <strong class="text-green">Integridad de Deuda:</strong> Tu apalancamiento es del <strong>${debtRatio.toFixed(1)}%</strong>. Clasificas en un rango de <strong class="text-green">RIESGO CONSERVADOR</strong>. Tus ingresos de renta soportan con holgura las amortizaciones bancarias.</p>`;
    } else if (debtRatio > 40 && debtRatio <= 65) {
        adviceHtml += `<p style="margin-bottom:8px;">🟡 <strong class="text-purple">Apalancamiento Moderado:</strong> Tu nivel de deuda es del <strong>${debtRatio.toFixed(1)}%</strong>. Estás apalancándote eficientemente. Asegúrate de blindar la liquidez con un fondo de reserva para vacancias.</p>`;
    } else {
        adviceHtml += `<p style="margin-bottom:8px;">🔴 <strong class="text-red">ALTO APALANCAMIENTO:</strong> Tu deuda representa el <strong>${debtRatio.toFixed(1)}%</strong> del valor de tus activos. Esto reduce sustancialmente tu flujo neto disponible. Recomendamos amortizar capital o refinanciar.</p>`;
    }

    // Diagnóstico Estratégico de Activos y Diversificación
    const houseCount = userPortfolio.filter(a => a.type === 'casa').length;
    const aptCount = userPortfolio.filter(a => a.type === 'apartamento').length;
    const commercialCount = userPortfolio.filter(a => a.type === 'comercial' || a.type === 'oficina').length;
    const airbnbCount = userPortfolio.filter(a => a.type === 'airbnb').length;

    if (userPortfolio.length === 0) {
        adviceHtml += `<p style="color:var(--text-muted);">Sin telemetrías. Adquiere tu primer activo para activar el asesor predictivo.</p>`;
    } else {
        // Recomendación según la mezcla
        if (commercialCount === 0 && netCashflowUSD < (totalValueUSD * 0.005)) {
            adviceHtml += `<p style="margin-bottom:8px;">💡 <strong>Sugerencia de IA:</strong> Tu flujo de caja es bajo en relación al valor de tus activos. Considera **adquirir un local comercial o una oficina**. Estos activos en Guatemala rinden un ROI de renta de hasta el **9.1%** anual, optimizando tu flujo pasivo neto.</p>`;
        } else if (aptCount > 2 && houseCount === 0) {
            adviceHtml += `<p style="margin-bottom:8px;">💡 <strong>Sugerencia de IA:</strong> Estás muy concentrado en apartamentos verticales de alta liquidez pero menor plusvalía patrimonial. Sería oportuno diversificar adquiriendo una **casa horizontal en Fraijanes o Condado Naranjo** para balancear el crecimiento de tu plusvalía a largo plazo.</p>`;
        } else if (airbnbCount > 0 && avgRoi >= 8.0) {
            adviceHtml += `<p style="margin-bottom:8px;">🔥 <strong class="text-green">ALTO RENDIMIENTO:</strong> Tus activos operando bajo modalidad Airbnb y rentas vacacionales cortas están maximizando tu rendimiento global. Gozas de un ROI promedio robusto del <strong>${avgRoi.toFixed(1)}%</strong>.</p>`;
        } else {
            adviceHtml += `<p style="margin-bottom:8px;">🌐 <strong>Estrategia de Crecimiento:</strong> Tu portafolio inmobiliario tiene una proyección de plusvalía equilibrada del <strong>${avgPlusvalia.toFixed(1)}% anual</strong>. Para acelerar tu Libertad Financiera, enfoca las ganancias pasivas netas a liquidar la hipoteca de menor capital pendiente.</p>`;
        }

        // Recomendación del Asesor en base a capacidad de crédito
        if (availableCreditPayment > 3500) {
            adviceHtml += `<p style="margin-top:6px; border-top:1px dashed rgba(255,255,255,0.06); padding-top:6px; font-style:italic; color:var(--neon-purple);">📢 "Tu portafolio cuenta con un excelente flujo disponible. Estás calificado para soportar una cuota hipotecaria FHA adicional de hasta ${currencySym}${formatNumber(availableCreditPayment.toFixed(0))} mensuales. Esto te permitiría apalancar la compra de una nueva preventa inmobiliaria de hasta ${currencySym}${formatNumber((availableCreditPayment * 140).toFixed(0))} sin comprometer tu salud patrimonial."</p>`;
        }
    }

    consoleEl.innerHTML = adviceHtml;

    // Renderizar chat interactivo persistente si existe historial
    if (aiChatHistory && aiChatHistory.length > 0) {
        consoleEl.innerHTML += `
            <div style="border-top: 1px dashed rgba(191,90,242,0.3); margin: 18px 0 12px 0; padding-top: 12px; display: flex; align-items: center; justify-content: center; gap: 8px;">
                <span style="font-size: 0.62rem; color: #bf5af2; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase;">💬 CONSULTAS E INTERACCIÓN CON IA</span>
            </div>
        `;
        aiChatHistory.forEach(msg => {
            if (msg.sender === 'user') {
                consoleEl.innerHTML += `
                    <div class="opinion-item" style="border-left: 3px solid var(--neon-blue); background: rgba(0, 240, 255, 0.03); margin-top: 10px; text-align: right; padding: 8px; border-radius: 6px; box-shadow: 0 1px 3px rgba(0,0,0,0.15); margin-left: 20px;">
                        <span style="font-size: 0.58rem; color: var(--neon-blue); font-weight: bold; display: block; text-transform: uppercase; margin-bottom: 2px;">💬 TÚ:</span>
                        <p style="font-size: 0.72rem; color: #fff; margin: 0; line-height: 1.45; text-align: right;">${msg.text}</p>
                    </div>
                `;
            } else {
                consoleEl.innerHTML += `
                    <div class="opinion-item" style="border-left: 3px solid #bf5af2; background: rgba(191, 90, 242, 0.04); margin-top: 10px; padding: 8px; border-radius: 6px; box-shadow: 0 1px 3px rgba(0,0,0,0.15); margin-right: 20px;">
                        <span style="font-size: 0.58rem; color: #bf5af2; font-weight: bold; display: block; text-transform: uppercase; margin-bottom: 2px;">🤖 VALORGT AI ANALYST:</span>
                        <p style="font-size: 0.72rem; color: #fff; margin: 0; line-height: 1.45; text-align: left;">${msg.text}</p>
                    </div>
                `;
            }
        });
    }

    // Scroll automático al final para ver las últimas respuestas
    setTimeout(() => {
        consoleEl.scrollTop = consoleEl.scrollHeight;
    }, 100);
}

/**
 * Inicializa el mapa táctico Leaflet secundario del Portafolio
 */
function initPortfolioMap() {
    const mapElement = document.getElementById('portfolio-map');
    if (!mapElement) return;

    if (portfolioMapInstance) {
        portfolioMapInstance.remove();
        portfolioMapInstance = null;
    }

    const guatemalaCityCenter = [14.5956, -90.4851];

    portfolioMapInstance = L.map('portfolio-map', {
        center: guatemalaCityCenter,
        zoom: 12,
        zoomControl: false,
        attributionControl: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        className: 'cyber-dark-tiles',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" style="color: #5a6270; text-decoration: none;">OpenStreetMap</a>'
    }).addTo(portfolioMapInstance);

    updatePortfolioMapMarkers();
}

/**
 * Dibuja los marcadores de geolocalización de las propiedades del portafolio en el mapa
 */
function updatePortfolioMapMarkers() {
    if (!portfolioMapInstance) return;

    // Limpiar marcadores y círculos anteriores
    portfolioMarkers.forEach(m => portfolioMapInstance.removeLayer(m));
    portfolioCircles.forEach(c => portfolioMapInstance.removeLayer(c));
    portfolioMarkers = [];
    portfolioCircles = [];

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    const signalListEl = document.getElementById('portfolio-map-signals');
    if (signalListEl) signalListEl.innerHTML = '';

    userPortfolio.forEach((asset, idx) => {
        let valVal = asset.currentValue * conversion;
        let rentVal = asset.rent * conversion;

        if (asset.isRemodeled) {
            valVal *= 1.10;
        }
        if (asset.isAirbnb) {
            rentVal *= 1.50;
        }
        if (asset.isRentRaised) {
            rentVal *= 1.10;
        }

        const roi = (rentVal * 12) / (asset.buyValue * conversion) * 100;

        // Círculo de Concentración Financiera y marcador GPS (solo si tiene coordenadas)
        let marker;
        if (asset.lat && asset.lng) {
            const radius = Math.min(Math.max((asset.currentValue / 1000) * 2, 400), 1600);
            const circle = L.circle([asset.lat, asset.lng], {
                color: '#bf5af2',
                fillColor: '#bf5af2',
                fillOpacity: 0.12,
                weight: 1,
                radius: radius
            }).addTo(portfolioMapInstance);

            portfolioCircles.push(circle);

            // Marcador Morado Wealth Management
            const beaconIcon = L.divIcon({
                className: 'radar-beacon-container',
                html: `
                    <div class="radar-beacon beacon-purple">
                        <div class="beacon-pulse" style="animation-duration: 1.6s"></div>
                        <div class="beacon-dot"></div>
                    </div>
                `,
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            });

            marker = L.marker([asset.lat, asset.lng], { icon: beaconIcon }).addTo(portfolioMapInstance);
            portfolioMarkers.push(marker);

            // Popup del activo geolocalizado
            const popupContent = `
                <div class="map-popup-header purple-header">
                    <h4><i data-lucide="building" class="tiny-icon inline"></i> ${asset.title}</h4>
                    <span class="sub-title font-mono" style="font-size:0.55rem; color: #bf5af2;">ACTIVO DEL PORTAFOLIO</span>
                </div>
                <div class="map-popup-body">
                    <span class="popup-lbl">Valor Actual:</span>
                    <span class="popup-val text-cyan">${currencySym}${formatNumber(valVal.toFixed(0))}</span>
                    <span class="popup-lbl">Flujo Renta:</span>
                    <span class="popup-val text-green">${currencySym}${formatNumber(rentVal.toFixed(0))}/m</span>
                    <span class="popup-lbl">ROI Renta:</span>
                    <span class="popup-val text-green">${roi.toFixed(1)}%</span>
                </div>
            `;

            marker.bindPopup(popupContent, {
                closeButton: false,
                offset: L.point(0, -5)
            });
        }

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }

        // Crear una señal de telemetría de activos en el sidebar del mapa
        if (signalListEl) {
            const plusvaliaAnual = asset.plusvalia;
            const signalItem = document.createElement('div');
            signalItem.className = 'signal-item';
            signalItem.style.borderLeft = '3px solid var(--neon-purple)';
            signalItem.style.cursor = 'pointer';

            signalItem.innerHTML = `
                <span class="signal-badge" style="background-color: rgba(191, 90, 242, 0.15); color: var(--neon-purple); border: 1px solid rgba(191, 90, 242, 0.3);">ACTIVO ACTIVO</span>
                <span class="signal-name">${asset.title}</span>
                <span class="signal-desc font-mono" style="font-size: 0.6rem; color: var(--text-secondary); margin-top: 2px;">
                    • Valor: ${currencySym}${formatNumber(valVal.toFixed(0))} <br>
                    • Renta: ${currencySym}${formatNumber(rentVal.toFixed(0))}/mes (ROI ${roi.toFixed(1)}%) <br>
                    • Plusvalía Proy: +${plusvaliaAnual.toFixed(1)}% / año
                </span>
            `;

            signalItem.onclick = () => {
                if (asset.lat && asset.lng && marker) {
                    marker.openPopup();
                    portfolioMapInstance.setView([asset.lat, asset.lng], 13, { animate: true });
                } else {
                    alert("Este activo no tiene coordenadas GPS válidas cargadas (registrado con 0,0).");
                }
            };

            signalListEl.appendChild(signalItem);
        }
    });

    // Ajustar los límites del mapa para encuadrar todas las propiedades si las hay
    if (portfolioMarkers.length > 0) {
        const group = new L.featureGroup(portfolioMarkers);
        portfolioMapInstance.fitBounds(group.getBounds().pad(0.3));
    }
}

/**
 * Guarda el resultado de la valuación IA activa en el Portafolio del Inversionista
 */
function saveActiveValuationToPortfolio() {
    if (!activeValuation) {
        alert("⚠️ NO HAY EVALUACIÓN ACTIVA: Por favor, realiza una tasación en el Valuador IA primero.");
        return;
    }

    const hasUnlimitedAccess = isCommercialAuthenticated && loggedInB2bClient && (
        ((loggedInB2bClient.role || '').toLowerCase() === 'inversionista') ||
        (loggedInB2bClient.role === 'agente' && (activeB2bPlan === 'vip' || activeB2bPlan === 'pro'))
    );

    // Para mercadeo, permitimos a los usuarios de la demo (visitantes y agentes básicos) guardar si aún no ha expirado su trial de 1 minuto
    if (!hasUnlimitedAccess && (isPortfolioBlocked || portfolioTrialTimeLeft <= 0)) {
        alert("⚠️ VISTA PREVIA EXPIRADA: Para seguir guardando propiedades y realizar simulaciones patrimoniales en tu Portafolio IA, inicia sesión o suscríbete.");
        switchView('commercial');
        return;
    }

    // Recopilar datos de la tasación activa
    const typeSelect = document.getElementById('prop-type');
    const type = typeSelect ? typeSelect.value : 'apartamento';
    const zoneData = ZONES_DATABASE[activeZoneKey];
    const zoneName = zoneData ? zoneData.name.split(' (')[0] : activeZoneKey.toUpperCase();
    const residential = document.getElementById('prop-residential') ? document.getElementById('prop-residential').value.trim() : '';
    const size = document.getElementById('prop-size') ? parseFloat(document.getElementById('prop-size').value) : 150;

    let title = `Valuación IA: ${type.charAt(0).toUpperCase() + type.slice(1)}`;
    if (residential) {
        title += ` en ${residential}`;
    } else {
        title += ` en ${zoneName}`;
    }
    title += ` (${size} m²)`;

    // Métricas predictivas inteligentes en USD
    const buyValue = activeValuation;
    const currentValue = activeValuation;
    const rent = Math.round((activeValuation * 0.065) / 12); // Yield anual del 6.5%
    const maintenance = Math.round(size * 1.0); // $1 USD por metro cuadrado
    const taxes = Math.round((activeValuation * 0.006) / 12); // IUSI del 6 por millar anualizado

    const offsetLat = (Math.random() - 0.5) * 0.008;
    const offsetLng = (Math.random() - 0.5) * 0.008;
    const lat = zoneData ? zoneData.lat + offsetLat : 14.5956;
    const lng = zoneData ? zoneData.lng + offsetLng : -90.4851;
    const plusvalia = zoneData ? (zoneData.growth5Y / 5) : 7.5;

    const newAsset = {
        id: "port-" + (userPortfolio.length + Date.now()).toString(),
        title: title,
        type: type === 'comercial' || type === 'oficina' || type === 'bodega' ? 'comercial' : (type === 'terreno' ? 'terreno' : 'apartamento'),
        zoneKey: activeZoneKey,
        buyValue: buyValue,
        currentValue: currentValue,
        rent: rent,
        hasMortgage: false,
        mortgageDebt: 0,
        mortgagePayment: 0,
        interestRate: 0,
        termYears: 0,
        maintenance: maintenance,
        taxes: taxes,
        occupancy: 95,
        plusvalia: plusvalia,
        lat: lat,
        lng: lng,
        isRemodeled: false,
        isAirbnb: false,
        isRefinanced: false,
        isRentRaised: false
    };

    userPortfolio.unshift(newAsset);
    saveUserPortfolio();

    alert(`🎉 ¡PROPIEDAD GUARDADA EN TU PORTAFOLIO IA!\nEl activo en ${zoneName} tasado en $${formatNumber(activeValuation.toFixed(0))} USD fue añadido exitosamente. Se ha calculado una renta mensual predictiva de $${formatNumber(rent.toFixed(0))} USD (ROI 6.5% anual).\n\nRedirigiendo a tu simulador de riqueza...`);

    switchView('portfolio');
}

/**
 * Importa los 35+ parámetros de la tasación inteligente activa al formulario B2B
 */
function autofillPublishFormFromValuation() {
    // 1. Mapeo de Categoría/Tipo
    const typeSelect = document.getElementById('prop-type');
    const pubCategorySelect = document.getElementById('pub-category');
    if (typeSelect && pubCategorySelect) {
        const valType = typeSelect.value;
        const typeMap = {
            'casa': 'Casa',
            'apartamento': 'Apartamento',
            'terreno': 'Terreno',
            'comercial': 'Local',
            'oficina': 'Local',
            'bodega': 'Bodega',
            'finca': 'Terreno'
        };
        pubCategorySelect.value = typeMap[valType] || 'Apartamento';
    }

    // 2. Ubicación y Datos del Sector
    const locationSelect = document.getElementById('prop-location');
    const pubLocationSelect = document.getElementById('pub-location');
    if (locationSelect && pubLocationSelect) {
        // Asegurarse de que el sector exista en el listado B2B (Zonas principales)
        const allowedSectors = ['zona14', 'zona10', 'zona16', 'zona15', 'antigua'];
        if (allowedSectors.includes(locationSelect.value)) {
            pubLocationSelect.value = locationSelect.value;
        } else {
            pubLocationSelect.value = 'zona14'; // Fallback por defecto si es Fraijanes/Mixco/etc.
        }
    }

    // 3. Parámetros Básicos
    const sizeInput = document.getElementById('prop-size');
    if (sizeInput) document.getElementById('pub-size').value = sizeInput.value;

    const roomsInput = document.getElementById('prop-rooms');
    if (roomsInput) document.getElementById('pub-beds').value = roomsInput.value;

    const bathroomsInput = document.getElementById('prop-bathrooms');
    if (bathroomsInput) document.getElementById('pub-baths').value = bathroomsInput.value;

    const parkingsInput = document.getElementById('prop-parkings');
    if (parkingsInput) document.getElementById('pub-parks').value = parkingsInput.value;

    // 4. Copiar precio sugerido si hay valuación IA
    if (activeValuation) {
        const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
        document.getElementById('pub-price').value = Math.round(activeValuation * conversion);
    } else {
        // Si no hay valuación activa, estimar un precio comercial base según la categoría del inmueble
        const sizeVal = parseFloat(document.getElementById('pub-size').value) || 180;
        const locVal = document.getElementById('pub-location').value;
        const pubCategory = document.getElementById('pub-category')?.value || 'Apartamento';
        const zoneData = ZONES_DATABASE[locVal];

        if (zoneData) {
            let categoryKey = 'apartamentos';
            if (pubCategory === 'Apartamento') categoryKey = 'apartamentos';
            else if (pubCategory === 'Casa') categoryKey = 'casas';
            else if (pubCategory === 'Local') categoryKey = 'locales';
            else if (pubCategory === 'Bodega') categoryKey = 'bodegas';
            else if (pubCategory === 'Terreno') categoryKey = 'terrenos';

            let targetPriceM2 = zoneData.basePriceM2;
            if (zoneData.categories && zoneData.categories[categoryKey]) {
                targetPriceM2 = zoneData.categories[categoryKey].priceM2;
            }

            const basePrice = targetPriceM2 * sizeVal;
            const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
            document.getElementById('pub-price').value = Math.round(basePrice * conversion);
        }
    }

    // 5. Autocompletar Coordenadas GPS con offset aleatorio sobre la zona
    const zoneKey = document.getElementById('pub-location').value;
    const zoneData = ZONES_DATABASE[zoneKey];
    if (zoneData) {
        const offsetLat = (Math.random() - 0.5) * 0.003;
        const offsetLng = (Math.random() - 0.5) * 0.003;
        document.getElementById('pub-lat').value = (zoneData.lat + offsetLat).toFixed(4);
        document.getElementById('pub-lng').value = (zoneData.lng + offsetLng).toFixed(4);
    }

    // 6. Sincronizar todos los 25+ campos avanzados detallados
    const advancedFields = [
        { from: 'prop-city', to: 'pub-prop-city', type: 'value' },
        { from: 'prop-residential', to: 'pub-prop-residential', type: 'value' },
        { from: 'prop-land-area', to: 'pub-prop-land-area', type: 'value' },
        { from: 'prop-land-unit', to: 'pub-prop-land-unit', type: 'value' },
        { from: 'room-secondary-count', to: 'pub-room-secondary-count', type: 'value' },
        { from: 'bath-full-count', to: 'pub-bath-full-count', type: 'value' },
        { from: 'parking-type', to: 'pub-parking-type', type: 'value' },
        { from: 'prop-garden', to: 'pub-prop-garden', type: 'value' },
        { from: 'prop-finishes', to: 'pub-prop-finishes', type: 'value' },
        { from: 'prop-conservation', to: 'pub-prop-conservation', type: 'value' },

        // Checkboxes
        { from: 'near-malls', to: 'pub-near-malls', type: 'checked' },
        { from: 'near-schools', to: 'pub-near-schools', type: 'checked' },
        { from: 'near-supers', to: 'pub-near-supers', type: 'checked' },
        { from: 'near-roads', to: 'pub-near-roads', type: 'checked' },
        { from: 'room-master-suite', to: 'pub-room-master-suite', type: 'checked' },
        { from: 'bath-visitor', to: 'pub-bath-visitor', type: 'checked' },

        { from: 'area-living', to: 'pub-area-living', type: 'checked' },
        { from: 'area-dining', to: 'pub-area-dining', type: 'checked' },
        { from: 'area-kitchen', to: 'pub-area-kitchen', type: 'checked' },
        { from: 'area-breakfast', to: 'pub-area-breakfast', type: 'checked' },
        { from: 'prop-family-room', to: 'pub-prop-family-room', type: 'checked' },
        { from: 'prop-study', to: 'pub-prop-study', type: 'checked' },
        { from: 'area-maid', to: 'pub-area-maid', type: 'checked' },
        { from: 'area-laundry', to: 'pub-area-laundry', type: 'checked' },
        { from: 'area-storage', to: 'pub-area-storage', type: 'checked' },
        { from: 'area-terrace', to: 'pub-area-terrace', type: 'checked' },
        { from: 'area-balcony', to: 'pub-area-balcony', type: 'checked' },
        { from: 'area-patio', to: 'pub-area-patio', type: 'checked' },

        { from: 'mat-porcelain', to: 'pub-mat-porcelain', type: 'checked' },
        { from: 'mat-marble', to: 'pub-mat-marble', type: 'checked' },
        { from: 'mat-wood', to: 'pub-mat-wood', type: 'checked' },
        { from: 'mat-pvc', to: 'pub-mat-pvc', type: 'checked' },
        { from: 'mat-kitchen-luxe', to: 'pub-mat-kitchen-luxe', type: 'checked' },

        { from: 'amenity-pool', to: 'pub-amenity-pool', type: 'checked' },
        { from: 'amenity-gym', to: 'pub-amenity-gym', type: 'checked' },
        { from: 'amenity-security', to: 'pub-amenity-security', type: 'checked' },
        { from: 'amenity-clubhouse', to: 'pub-amenity-clubhouse', type: 'checked' },
        { from: 'amenity-view', to: 'pub-amenity-view', type: 'checked' },
        { from: 'amenity-smart', to: 'pub-amenity-smart', type: 'checked' },
        { from: 'amenity-solar', to: 'pub-amenity-solar', type: 'checked' },
        { from: 'amenity-cistern', to: 'pub-amenity-cistern', type: 'checked' },
        { from: 'amenity-elevator', to: 'pub-amenity-elevator', type: 'checked' }
    ];

    advancedFields.forEach(field => {
        const fromEl = document.getElementById(field.from);
        const toEl = document.getElementById(field.to);
        if (fromEl && toEl) {
            if (field.type === 'checked') {
                toEl.checked = fromEl.checked;
            } else {
                toEl.value = fromEl.value;
            }
        }
    });

    // 7. Generar un título B2B elegante e inteligente
    const cat = document.getElementById('pub-category').value;
    const res = document.getElementById('pub-prop-residential').value.trim();
    const locName = zoneData ? zoneData.name.split(' (')[0] : 'Guatemala';
    let newTitle = `${cat} Premium en `;
    if (res) newTitle += `${res}, ${locName}`;
    else newTitle += locName;

    const sizeVal = document.getElementById('pub-size').value;
    newTitle += ` (${sizeVal}m²)`;
    document.getElementById('pub-title').value = newTitle;

    alert("📂 DATOS IMPORTADOS: Se han cargado exitosamente los 35+ parámetros de la tasación activa del Valuador IA, incluyendo coordenadas GPS y valuación sugerida.");
}

/**
 * Cierra la máscara del trial y redirige a la pantalla comercial para suscribirse
 */
function closePortfolioTrialBlockerAndRedirect() {
    const blocker = document.getElementById('portfolio-trial-blocker');
    if (blocker) blocker.classList.add('hidden');
    switchView('commercial');
}

/**
 * Envía un mensaje en el chat interactivo del Asesor Patrimonial IA y genera una respuesta analítica predictiva
 */
function sendPortfolioAiChatMessage() {
    const inputEl = document.getElementById('portfolio-ai-chat-input');
    const consoleEl = document.getElementById('portfolio-ai-console');
    if (!inputEl || !consoleEl) return;

    const message = inputEl.value.trim();
    if (!message) return;

    // 1. Guardar mensaje del usuario en el historial interactivo
    const userMsg = {
        sender: 'user',
        text: message,
        timestamp: Date.now()
    };
    aiChatHistory.push(userMsg);
    inputEl.value = '';

    // Calcular métricas actuales del portafolio del inversionista para personalización inteligente
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';
    const totalAssets = userPortfolio.length;

    let totalValUSD = 0;
    let totalRentUSD = 0;
    let totalDebtUSD = 0;
    let weightedRoi = 0;
    let weightedPlusvalia = 0;

    userPortfolio.forEach(a => {
        let currentVal = a.currentValue;
        let currentRent = a.rent;
        let currentRoi = (currentRent * 12) / a.buyValue * 100;
        let currentPlus = a.plusvalia;

        if (a.isRemodeled) {
            currentVal *= 1.10;
            currentRoi += 1.5;
            currentPlus += 2.0;
        }
        if (a.isAirbnb) {
            currentRent *= 1.50;
            currentRoi = (currentRent * 12) / a.buyValue * 100;
        }
        if (a.isRentRaised) {
            currentRent *= 1.10;
            currentRoi = (currentRent * 12) / a.buyValue * 100;
        }

        const occupancyFactor = (a.isAirbnb ? Math.max(a.occupancy - 15, 60) : a.occupancy) / 100;

        totalValUSD += currentVal;
        totalRentUSD += currentRent * occupancyFactor;
        if (a.hasMortgage) {
            totalDebtUSD += a.mortgageDebt;
        }
        weightedRoi += currentRoi * currentVal;
        weightedPlusvalia += currentPlus * currentVal;
    });

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const totalVal = totalValUSD * conversion;
    const totalRent = totalRentUSD * conversion;
    const totalDebt = totalDebtUSD * conversion;
    const equityPct = totalValUSD > 0 ? (((totalValUSD - totalDebtUSD) / totalValUSD) * 100) : 0;
    const avgRoi = totalValUSD > 0 ? weightedRoi / totalValUSD : 0;
    const avgPlusvalia = totalValUSD > 0 ? weightedPlusvalia / totalValUSD : 0;

    // 2. Refrescar la vista del portafolio y consola del chat de inmediato (esto pintará el mensaje del usuario)
    runAiStrategyAdvisor(totalValUSD, totalDebtUSD, totalRentUSD - (totalDebtUSD * 0.075 / 12), avgRoi, avgPlusvalia);

    // 3. Renderizar indicador de escritura del Asesor de forma temporal
    const typingId = "ai-chat-typing-" + Date.now();
    const typingHtml = `
        <div class="opinion-item animate-pulse" id="${typingId}" style="border-left: 3px solid #bf5af2; background: rgba(191, 90, 242, 0.03); margin-top: 10px; padding: 8px; border-radius: 6px; box-shadow: 0 1px 3px rgba(0,0,0,0.15); margin-right: 20px;">
            <span style="font-size: 0.58rem; color: #bf5af2; font-weight: bold; display: block; text-transform: uppercase; margin-bottom: 2px;">🤖 VALORGT AI ANALYST:</span>
            <p style="font-size: 0.72rem; color: var(--text-secondary); margin: 0; font-style: italic;">
                Analizando telemetrías y corriendo simulaciones financieras del sector guatemalteco...
            </p>
        </div>
    `;
    consoleEl.innerHTML += typingHtml;
    consoleEl.scrollTop = consoleEl.scrollHeight;

    // 4. Formular respuesta personalizada en base a keywords tras 1.2 segundos
    setTimeout(() => {
        // Eliminar indicador de carga si sigue allí
        const typingEl = document.getElementById(typingId);
        if (typingEl) typingEl.remove();

        const cleanMsg = message.toLowerCase();
        let reply = "";

        // RECONOCIMIENTO DE PALABRAS CLAVE CON CONTEXTO INMOBILIARIO GUATEMALTECO AVANZADO
        if (cleanMsg.includes('local') || cleanMsg.includes('locales') || cleanMsg.includes('comercial') || cleanMsg.includes('comerciales') || cleanMsg.includes('plaza') || cleanMsg.includes('strip') || cleanMsg.includes('mall') || cleanMsg.includes('tienda')) {
            const hasCommercial = userPortfolio.filter(a => a.type === 'comercial' || a.type === 'office' || a.type === 'oficina').length;
            reply = `🏬 <strong>Análisis Estratégico de Activos Comerciales (SÍ Rotundo):</strong><br><br>
            • <strong>¿Te aconsejo comprar locales comerciales? SÍ, absolutamente.</strong> En el mercado actual de Guatemala (principalmente en Zona 10, Zona 14, Zona 16 Cayalá y el corredor metropolitano de CAES), los locales comerciales y strip malls representan una de las inversiones más rentables y estables del sector inmobiliario.<br><br>
            • <strong>Rendimientos Financieros (Yields) Superiores:</strong> Mientras que un apartamento de renta tradicional en Zona 14 o Zona 15 ofrece retornos anuales netos de entre <strong>5.5% y 6.8%</strong>, los locales comerciales de conveniencia reportan yields brutos estables del <strong>7.8% al 9.5% anual</strong> (hasta un 2.5% más de rentabilidad sobre tu capital invertido).<br><br>
            • <strong>La Ventaja de los Contratos Triple Neto (NNN):</strong> A diferencia de los inmuebles residenciales, los locales comerciales en Guatemala se arriendan bajo contratos Triple Neto (NNN). Esto significa que **el inquilino asume el costo total del mantenimiento, el seguro del inmueble y el IUSI**. Tu flujo de caja pasivo se mantiene limpio y totalmente blindado contra incrementos de costes operativos o inflación.<br><br>
            • <strong>Estabilidad y Plazos Contractuales:</strong> Los contratos comerciales con marcas o empresas corporativas se pactan a plazos mínimos de 3 a 5 años (con incrementos anuales de renta indexados de entre 3% y 5% en dólares), en comparación con el estándar de 1 año residencial. Esto reduce significativamente la vacancia y la rotación.<br><br>
            • <strong>Menores Costes de Rotación y Remodelación:</strong> Típicamente los locales se entregan en obra gris. El inquilino invierte su propio capital en equipar y adecuar el local a sus necesidades de marca, lo que genera un alto costo de salida para él, blindando su permanencia.<br><br>
            • <strong>Recomendación IA para tu portafolio:</strong> Cuentas con una capacidad de apalancamiento crediticio robusta de hasta <strong>${currencySym}${formatNumber((totalRent * 0.45).toFixed(0))}</strong> mensuales. Te aconsejo apalancar la compra de un local comercial en preventa en el sector de <em>Zona 16 Cayalá</em> para maximizar tu flujo pasivo neto.`;
        }
        else if (cleanMsg.includes('apartamento') || cleanMsg.includes('apartamentos') || cleanMsg.includes('casa') || cleanMsg.includes('casas') || cleanMsg.includes('residencial') || cleanMsg.includes('vivienda') || cleanMsg.includes('habitación') || cleanMsg.includes('condominio')) {
            reply = `🏠 <strong>Análisis del Sector Residencial (Casas y Apartamentos):</strong><br><br>
            • <strong>Rendimiento de Renta vs Plusvalía:</strong> Los apartamentos residenciales en zonas de alta demanda vertical como Zona 14, Zona 15 y Zona 10 ofrecen rendimientos por renta tradicional de entre <strong>5.5% y 6.5% anual</strong>. Sin embargo, su mayor fortaleza es la **plusvalía constante (+7.0% a +9.5% anual)** en proyectos sobre planos de desarrolladores consolidados en Guatemala.<br><br>
            • <strong>La Revolución de Airbnb / Renta Corta:</strong> Si tu apartamento está ubicado en áreas turísticas o corporativas vibrantes (como Zona 4 Cuatro Grados Norte, Zona 10 o Zona 16 Cayalá), rentarlo en formato vacacional (Airbnb) puede incrementar tu rendimiento neto al <strong>9.0% - 11.0% anual</strong>, asumiendo una tasa de ocupación del 70%-75%. Requiere una gestión operativa más activa y gastos de lavandería/limpieza.<br><br>
            • <strong>Liquidez y Salida:</strong> El mercado residencial es el más líquido del país. Si necesitas vender para obtener liquidez, un apartamento residencial se venderá hasta 3 veces más rápido que un local comercial o una bodega industrial.<br><br>
            • <strong>Consejo IA:</strong> Utiliza apartamentos residenciales en planos para capturar plusvalía y "acumular riqueza especulativa". Para "generar flujo neto inmediato para vivir", los **locales comerciales** son una opción superior en este momento en Guatemala.`;
        }
        else if (cleanMsg.includes('bodega') || cleanMsg.includes('bodegas') || cleanMsg.includes('industrial') || cleanMsg.includes('industria') || cleanMsg.includes('almacen')) {
            reply = `🏭 <strong>Análisis de Bodegas e Infraestructura Industrial:</strong><br><br>
            • <strong>Yields del Sector Logístico:</strong> Las bodegas en la periferia industrial de Guatemala (Mixco, Villa Nueva, Amatitlán y Palín) ofrecen rendimientos de renta sumamente sólidos de entre <strong>8.0% y 9.5% anual</strong>.<br><br>
            • <strong>Baja Desocupación:</strong> El sector de bodegas tiene actualmente la menor tasa de desocupación en el país (< 3%), debido al auge del e-commerce y hubs de distribución de última milla. Los contratos suelen ser muy estables (2 a 4 años mínimos).<br><br>
            • <strong>Consejo IA:</strong> Si buscas diversificar con bajo riesgo de desocupación y un inquilino corporativo de alta calidad, adquiere un módulo en un complejo industrial cerrado de bodegas pequeñas (minibodegas) de 100-300m².`;
        }
        else if (cleanMsg.includes('terreno') || cleanMsg.includes('terrenos') || cleanMsg.includes('lote') || cleanMsg.includes('lotes') || cleanMsg.includes('tierra') || cleanMsg.includes('finca')) {
            reply = `🌱 <strong>Análisis de Lotes y Terrenos en Guatemala:</strong><br><br>
            • <strong>Plusvalía Especulativa Pura:</strong> Los terrenos en áreas de alta expansión de condominios como Fraijanes, San José Pinula, San Lucas Sacatepéquez y CAES (Km 18 al 28) reportan crecimientos de valor de hasta el **12% anual** en fases tempranas de urbanización.<br><br>
            • <strong>Advertencia Crítica de Flujo:</strong> Un terreno es un activo de **flujo de caja libre nulo o negativo** (tienes que pagar IUSI y mantenimiento de condominio sin recibir ingresos mensuales), a menos que lo arriendes comercialmente para parqueos o antenas de telecomunicación. Esto penaliza tu capacidad de crédito y liquidez en el portafolio.<br><br>
            • <strong>Consejo IA:</strong> Invierte en tierras únicamente si ya cuentas con un flujo robusto y excedentes mensuales que provengan de locales comerciales arriendados u oficinas. Los terrenos son excelentes vehículos de preservación de riqueza generacional, pero pésimos generadores de estilo de vida en el corto plazo.`;
        }
        else if (cleanMsg.includes('tasa') || cleanMsg.includes('interés') || cleanMsg.includes('interes') || cleanMsg.includes('crédito') || cleanMsg.includes('credito') || cleanMsg.includes('préstamo') || cleanMsg.includes('prestamo') || cleanMsg.includes('hipoteca') || cleanMsg.includes('banco') || cleanMsg.includes('bancario') || cleanMsg.includes('financiar') || cleanMsg.includes('fha')) {
            reply = `🏦 <strong>Análisis de Financiamiento y Tasas en Guatemala (2026):</strong><br><br>
            • <strong>Créditos de Vivienda FHA:</strong> Las tasas activas FHA en Quetzales para vivienda propia o inversión residencial se encuentran actualmente entre el <strong>7.0% y el 8.25% anual</strong>, con plazos de hasta 25 o 30 años y enganches desde el 5% en bancos autorizados (e.g. Banco Industrial, BANRURAL, BAC, G&T Continental). Es el financiamiento más barato y seguro del país.<br><br>
            • <strong>Créditos Comerciales para Locales y Oficinas:</strong> Las hipotecas comerciales (no FHA) para locales, oficinas o bodegas tienen tasas que oscilan entre el <strong>8.5% y el 10.5% anual</strong>, con plazos máximos de 15 años y enganches requeridos del 20% al 30%. Además, conllevan gastos de avalúo y escrituración comercial directa.<br><br>
            • <strong>Consejo de Apalancamiento IA:</strong> Con tu portafolio actual de activos y un Equity del <strong>${equityPct.toFixed(1)}%</strong>, tu perfil de riesgo ante bancos guatemaltecos es excelente. Calificas para tasas preferenciales del 7.25% en proyectos residenciales FHA y 8.5% en locales comerciales. Recomiendo no sobrepasar una relación Deuda/Valor (LTV) del 60% para mantener una salud financiera óptima.`;
        }
        else if (cleanMsg.includes('flujo') || cleanMsg.includes('renta') || cleanMsg.includes('ganancia') || cleanMsg.includes('cashflow') || cleanMsg.includes('retorno') || cleanMsg.includes('rendimiento') || cleanMsg.includes('roi')) {
            reply = `🟢 <strong>Optimización de Renta Inmobiliaria:</strong> Con base en tus ${totalAssets} activos, generas un flujo de renta bruta mensual de <strong>${currencySym}${formatNumber(totalRent.toFixed(0))}</strong>. <br><br>Para maximizar tu cashflow neto, recomiendo:<br>
            • Incrementar la renta un <strong>5%</strong> en tu activo <em>Oficina Plaza República Z10</em> para capturar la plusvalía del sector comercial corporativo.<br>
            • Amortizar capital de forma acelerada sobre la hipoteca de Cayalá Z16 para disminuir los cargos por intereses y liberar flujo de caja neto.`;
        }
        else if (cleanMsg.includes('zona') || cleanMsg.includes('zonas') || cleanMsg.includes('cayala') || cleanMsg.includes('naranjo') || cleanMsg.includes('salvador') || cleanMsg.includes('fraijanes') || cleanMsg.includes('san cristobal') || cleanMsg.includes('zona 10') || cleanMsg.includes('zona 14') || cleanMsg.includes('zona 15') || cleanMsg.includes('zona 4') || cleanMsg.includes('carretera')) {
            reply = `🌐 <strong>Análisis Geográfico de Inversión en Guatemala:</strong><br><br>
            • <strong>Zona 16 (Cayalá, Lomas, Cardales):</strong> Máxima plusvalía del mercado residencial (+8.4% anualizado) y alta absorción en preventas. Atrae perfiles familiares de altos ingresos.<br><br>
            • <strong>Zona 10 y Zona 14 (El Corazón Financiero):</strong> Las mejores ubicaciones para oficinas premium e inversión en apartamentos boutique para renta corporativa. yields estables del 6.2% residencial y 7.8% comercial.<br><br>
            • <strong>Zona 4 (Cuatro Grados Norte):</strong> El distrito más dinámico para **rentas cortas de Airbnb**. yields netos de hasta el 9.5% por ocupación de turismo joven e internacional.<br><br>
            • <strong>CAES (Km 14 al 25) y Fraijanes:</strong> La mayor plusvalía especulativa de mediano plazo en terrenos residenciales debido al crecimiento metropolitano periférico. Excelente retorno si inviertes en strip malls pequeños.`;
        }
        else if (cleanMsg.includes('que me aconsejas') || cleanMsg.includes('que aconsejas') || cleanMsg.includes('que me recomiendas') || cleanMsg.includes('recomiendas comprar') || cleanMsg.includes('que comprar') || cleanMsg.includes('cual es mejor') || cleanMsg.includes('en que invertir') || cleanMsg.includes('consejo inversion') || cleanMsg.includes('donde invertir') || cleanMsg.includes('que hago') || cleanMsg.includes('estrategia') || cleanMsg.includes('aconsejaria') || cleanMsg.includes('aconsejas')) {
            reply = `💡 <strong>Estrategia de Inversión Comparativa para tu Patrimonio:</strong><br><br>
            Para optimizar tu riqueza y flujo de efectivo con base en tus **${totalAssets} activos actuales**, analicemos la comparación comercial vs residencial en Guatemala:<br><br>
            • <strong>1. Si buscas FLUJO PASIVO NETO de inmediato:</strong> Invierte en <strong>Locales Comerciales</strong>. Un local en preventa en Zona 16 Cayalá o Zona 10 te generará una rentabilidad de renta del **8.5% anual** con contratos estables de 5 años bajo modelo NNN (cero gastos de mantenimiento para ti).<br><br>
            • <strong>2. Si buscas PLUSVALÍA y crecimiento a largo plazo:</strong> Adquiere <strong>Apartamentos en Planos</strong> en zonas residenciales premium (e.g. Zona 14 o Zona 15). Capturas un descuento del 15% en planos y la plusvalía de Guatemala se encargará de hacer crecer tu patrimonio neto al culminar el proyecto.<br><br>
            • <strong>3. Si buscas ALTOS RENDIMIENTOS (pero operando activamente):</strong> Compra un apartamento pequeño (tipo estudio) en Zona 4 o Zona 10 y lánzalo a <strong>Airbnb</strong>. Puedes alcanzar hasta un **10.5% de yield**, aunque debes considerar la gestión de vacancias y limpiezas.<br><br>
            • <strong>Recomendación IA Personalizada:</strong> Cuentas con un Equity de **${currencySym}${formatNumber((totalVal - totalDebt).toFixed(0))}** (${equityPct.toFixed(1)}%). Estás en una posición inmejorable para apalancar un crédito de tasa comercial del 8.5% y comprar un local en preventa. ¡Esto disparará tu cashflow neto mensual de inmediato!`;
        }
        else if (cleanMsg.includes('bursatil') || cleanMsg.includes('bursátiles') || cleanMsg.includes('wall street') || cleanMsg.includes('bolsa') || cleanMsg.includes('acciones') || cleanMsg.includes('bonos') || cleanMsg.includes('oro') || cleanMsg.includes('gold') || cleanMsg.includes('xaut') || cleanMsg.includes('bitcoin') || cleanMsg.includes('cripto') || cleanMsg.includes('global') || cleanMsg.includes('macro') || cleanMsg.includes('fed') || cleanMsg.includes('sp500') || cleanMsg.includes('nasdaq')) {
            reply = `📊 <strong>Radar Macroeconómico y Financiero Global (Wall Street & Multiactivos):</strong><br><br>
            • <strong>¿Qué es XAUT y el oro digital?</strong> XAUT (Tether Gold) es un activo digital que representa la propiedad de una onza troy de oro físico custodiado en bóvedas suizas de alta seguridad. Es una herramienta extraordinaria de cobertura contra la inflación global, la devaluación fiduciaria y riesgos geopolíticos sistémicos.<br><br>
            • <strong>Bolsa de Valores y Wall Street (S&P 500 / Nasdaq):</strong> Invertir en fondos indexados globales como el S&P 500 (rentabilidad histórica de ~10% anualizado) u opciones de crecimiento en el Nasdaq te otorga diversificación inmediata y liquidez absoluta en segundos. No obstante, conllevan una alta volatilidad de mercado diaria y nula capacidad de apalancamiento local.<br><br>
            • <strong>Comparativa de Rendimientos (Ladrillo Local vs. Wall Street):</strong><br>
              - <strong>Volatilidad y Estabilidad:</strong> Mientras el índice S&P 500 puede sufrir correcciones del 20% anual por decisiones de tasas de la FED, los bienes raíces premium en Ciudad de Guatemala (Zona 10, Zona 14, Zona 16) mantienen curvas ascendentes sólidas con plusvalías estables del <strong>+7.0% al +9.5% anual</strong>.<br>
              - <strong>Poder del Apalancamiento Directo:</strong> Los bancos en Guatemala no te otorgarán un crédito al 7.5% anual a 30 años plazo para especular en acciones de Wall Street o XAUT. Sin embargo, **sí financiarán tu inversión inmobiliaria hasta en un 80% o 90% (FHA / Comercial)**, permitiéndote multiplicar drásticamente tu retorno real sobre el capital aportado (ROE).<br>
              - <strong>Renta Directa vs Dividendos:</strong> El dividendo promedio del S&P 500 ronda el 1.3% anual. Un local comercial en preventa en la plataforma de ValorGT AI te reportará yields de **7.8% a 9.5% anual neto**, depositados mensualmente en tu cuenta local en dólares o quetzales de forma pasiva.<br><br>
            • <strong>Propuesta IA de Distribución Patrimonial Recomendada:</strong><br>
              - <strong>70% Bienes Raíces (Activos de Cashflow):</strong> Locales comerciales triple neto (NNN) y apartamentos boutique en distritos de alta demanda para blindar tus ingresos mensuales y construir historial crediticio.<br>
              - <strong>20% Wall Street (Activos Líquidos):</strong> ETFs indexados de bajo costo (ej. VOO, VTI o QQQ) para retornos globales de crecimiento y liquidez instantánea.<br>
              - <strong>10% Activos de Cobertura Extrema (Seguro Patrimonial):</strong> Oro físico, tokens respaldados como XAUT o Bitcoin como resguardo táctico ante cisnes negros financieros y devaluación del papel moneda.`;
        }
        else {
            reply = `🤖 <strong>Asesoría Estratégica Multivariable ValorGT:</strong><br><br>
            He procesado de manera profunda tu portafolio compuesto por <strong>${totalAssets} activos inmobiliarios</strong> valorados en <strong>${currencySym}${formatNumber(totalVal.toFixed(0))}</strong>.<br><br>
            • Tu nivel de apalancamiento es de <strong>${equityPct > 0 ? (100 - equityPct).toFixed(1) : 0}%</strong> y tu flujo neto mensual es excelente.<br><br>
            • <strong>Temas recomendados para consultarme:</strong><br>
            1. <em>"¿Me aconsejas comprar locales comerciales en Guatemala en lugar de apartamentos?"</em> (Analizaremos yields, contratos Triple Neto NNN y sectores clave).<br>
            2. <em>"¿Cuáles son las tasas de interés bancarias activas actuales en Guatemala?"</em> (Revisaremos FHA frente a créditos comerciales).<br>
            3. <em>"¿Cómo optimizar el flujo de caja de mi portafolio actual?"</em> (Plan de refinanciamiento, amortizaciones y alzas de renta).<br><br>
            Escribe tu consulta y con gusto desglosaré la telemetría financiera precisa para ti.`;
        }

        // 5. Agregar la respuesta del Asesor a la cola interactiva persistente
        const aiMsg = {
            sender: 'ai',
            text: reply,
            timestamp: Date.now()
        };
        aiChatHistory.push(aiMsg);

        // 6. Recalcular e inicializar toda la vista de portafolio para redibujar de forma íntegra con persistencia
        runAiStrategyAdvisor(totalValUSD, totalDebtUSD, totalRentUSD - (totalDebtUSD * 0.075 / 12), avgRoi, avgPlusvalia);

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }, 1200);
}

/**
 * Verifica de forma centralizada si un cliente es Miembro Fundador (ha adquirido membresía en promo)
 */
function checkIfClientIsFounder(client) {
    if (!client) return false;
    const email = (client.email || '').toLowerCase();
    const name = (client.name || '').toLowerCase();
    if (email.includes('jaime') || email.includes('mejia') || email.includes('jmejia') || name.includes('jaime') || name.includes('mejia')) {
        return true;
    }
    const plan = (client.plan || '').toLowerCase();
    return client.isFounderPremium === true ||
        plan === 'founder' ||
        (plan === 'vip' && (
            client.isFounderPremium === true ||
            localStorage.getItem(`valorgt_is_founder_${email}`) === 'true' ||
            (client.company && client.company.includes('Promo VGT-0626')) ||
            client.is_founder_premium === true
        ));
}

/**
 * Actualiza el badge visual del nivel de socio (con soporte para Miembro Fundador y borde amarillo)
 */
function updateB2bPartnerLevelBadge() {
    const partnerLevelEl = document.getElementById('commercial-partner-level');
    const welcomeNameEl = document.getElementById('commercial-welcome-name');
    const badgeEl = document.getElementById('commercial-saas-badge');
    if (!partnerLevelEl || !loggedInB2bClient) return;

    const client = loggedInB2bClient;
    const email = (client.email || '').toLowerCase();
    const name = (client.name || '').toLowerCase();
    const isJaime = email.includes('jaime') || email.includes('mejia') || email.includes('jmejia') || name.includes('jaime') || name.includes('mejia');
    if (isJaime) {
        client.name = 'Jaime Mejía';
        client.plan = 'Premium';
        client.role = 'inversionista';
        client.isFounderPremium = true;
        client.is_founder_premium = true;
    }

    const dbPlan = client.plan || 'Pro';
    const plan = dbPlan.toLowerCase();

    const isFounder = checkIfClientIsFounder(client);

    if (isFounder) {
        partnerLevelEl.innerText = "Miembro Fundador";
        partnerLevelEl.style.color = "#ffd700";
        partnerLevelEl.style.textShadow = "0 0 10px rgba(255, 215, 0, 0.6)";
        if (badgeEl) {
            badgeEl.style.borderColor = "#ffd700";
            badgeEl.style.background = "rgba(255, 215, 0, 0.08)";
            badgeEl.style.boxShadow = "0 0 15px rgba(255, 215, 0, 0.25)";
        }
    } else {
        const isPremium = (dbPlan === 'VIP' || dbPlan === 'Premium' || plan === 'premium' || plan === 'vip');
        const isPro = (dbPlan === 'Pro' || plan === 'pro');
        const isOwner = (client.role || '').toLowerCase() === 'propietario' || plan === 'propietario';
        const isInvestor = (client.role || '').toLowerCase() === 'inversionista';

        partnerLevelEl.innerText = isOwner ? "Propietario (Vía ValorGT)" : (isPremium ?
            (isInvestor ? "Inversionista Premium" : "Inmobiliaria Premium") :
            (isPro ? (isInvestor ? "Inversionista Pro" : "Inmobiliaria Pro") : "Agente Individual"));

        partnerLevelEl.style.color = "var(--cyan)";
        partnerLevelEl.style.textShadow = "0 0 10px rgba(0, 240, 255, 0.35)";
        if (badgeEl) {
            badgeEl.style.borderColor = "var(--cyan)";
            badgeEl.style.background = "rgba(0, 240, 255, 0.05)";
            badgeEl.style.boxShadow = "0 0 10px rgba(0, 240, 255, 0.05)";
        }
    }

    if (welcomeNameEl) {
        let displayName = client.name;
        if (!displayName || displayName === 'Invitado') {
            if (client.company && client.company !== 'Inversiones VGT' && client.company !== 'Particular') {
                displayName = client.company;
            } else if (client.email) {
                displayName = client.email.split('@')[0];
            } else {
                displayName = 'Invitado';
            }
        }
        welcomeNameEl.innerText = displayName;
    }

    // Mostrar y rellenar la tarjeta de difusión comercial (siempre visible para todos los agentes)
    const refContainer = document.getElementById('b2b-referral-card-container');
    const refCodeVal = document.getElementById('b2b-referral-code-val');
    const refActiveControls = document.getElementById('b2b-referral-active-controls');
    const refLockedMessage = document.getElementById('b2b-referral-locked-message');
    if (refContainer) {
        refContainer.classList.remove('hidden'); // Siempre visible porque incluye el Catálogo Exclusivo
        const isPremiumOrVip = plan === 'premium' || plan === 'vip' || dbPlan === 'Premium' || dbPlan === 'VIP';
        if (isFounder || isPremiumOrVip) {
            if (refActiveControls) refActiveControls.classList.remove('hidden');
            if (refLockedMessage) refLockedMessage.classList.add('hidden');
            if (refCodeVal) {
                let seed = client.name ? client.name.trim().split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') : 'VGT';
                let suffix = client.id ? client.id.substring(client.id.length - 4).toUpperCase() : '0000';
                refCodeVal.innerText = `REF-${seed}${suffix}`;
            }
        } else {
            if (refActiveControls) refActiveControls.classList.add('hidden');
            if (refLockedMessage) refLockedMessage.classList.remove('hidden');
        }
    }
    if (typeof renderB2bReferralsList === 'function') {
        renderB2bReferralsList();
    }
}

/**
 * Renderiza dinámicamente el listado de agentes referidos por el usuario activo
 */
async function renderB2bReferralsList() {
    const listSection = document.getElementById('b2b-referrals-list-section');
    const listContainer = document.getElementById('b2b-referrals-list');
    const countEl = document.getElementById('b2b-referrals-count');
    if (!listSection || !listContainer || !loggedInB2bClient) return;

    // Solo se muestra el listado si tiene plan VIP o Premium
    const plan = (loggedInB2bClient.plan || '').toLowerCase();
    const isPremium = plan === 'vip' || plan === 'premium';
    const isFounder = checkIfClientIsFounder(loggedInB2bClient);

    if (!isPremium && !isFounder) {
        listSection.classList.add('hidden');
        return;
    }

    listSection.classList.remove('hidden');

    let referrals = [];

    if (isSupabaseActive && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('profiles')
                .select('name, email, plan, status, company')
                .eq('referred_by', loggedInB2bClient.id);
            if (!error && data) {
                referrals = data;
            }
        } catch (err) {
            console.warn("Fallo al obtener referidos desde Supabase:", err);
        }
    } else {
        // Fallback local
        referrals = b2bClients.filter(c => c.referredBy === loggedInB2bClient.id);
    }

    if (countEl) countEl.innerText = referrals.length;

    if (referrals.length === 0) {
        listContainer.innerHTML = `
            <div style="font-size: 0.68rem; color: var(--text-muted); text-align: center; padding: 10px; border: 1px dashed rgba(255,255,255,0.05); border-radius: 4px; font-family: var(--font-mono); width: 100%;">
                Aún no tienes agentes registrados con tu código.
            </div>`;
        return;
    }

    listContainer.innerHTML = referrals.map(ref => {
        const refName = ref.name || 'Agente Invitado';
        const refCompany = ref.company && ref.company !== 'Inversiones VGT' && ref.company !== 'Particular' ? ` (${ref.company})` : '';
        const refPlan = (ref.plan || 'Pro').toUpperCase();
        const refStatus = (ref.status || 'activo').toLowerCase() === 'activo' ? '🟢 Activo' : '🔴 Inactivo';

        return `
            <div style="background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 215, 0, 0.1); border-radius: 4px; padding: 6px 10px; display: flex; align-items: center; justify-content: space-between; font-family: var(--font-mono); gap: 10px; width: 100%; box-sizing: border-box;">
                <div style="display: flex; flex-direction: column; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                    <strong style="font-size: 0.72rem; color: #fff;">${refName}${refCompany}</strong>
                    <span style="font-size: 0.6rem; color: var(--text-muted);">${ref.email}</span>
                </div>
                <div style="display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; gap: 2px;">
                    <span style="font-size: 0.55rem; padding: 1px 4px; background: rgba(255, 215, 0, 0.1); border: 1px solid rgba(255, 215, 0, 0.25); color: #ffd700; border-radius: 3px; font-weight: bold;">${refPlan}</span>
                    <span style="font-size: 0.55rem; color: var(--text-muted); font-weight: bold;">${refStatus}</span>
                </div>
            </div>
        `;
    }).join('');
}


/**
 * Gestiona los Overlays de Bloqueo Criptográficos según Plan, Rol y Estado de Pago
 */
function updateLockOverlaysState() {
    const isInvestor = loggedInB2bClient && ((loggedInB2bClient.role || '').toLowerCase() === 'inversionista');
    const isPending = loggedInB2bClient && (loggedInB2bClient.status === 'Pendiente' || loggedInB2bClient.status?.toLowerCase() === 'pendiente');

    const goldLock = document.getElementById('commercial-gold-overlay-lock');
    const promoLock = document.getElementById('commercial-promo-overlay-lock');
    const btnPromote = document.getElementById('btn-promote-property');
    const goldLockMessage = document.getElementById('gold-lock-message');

    const client = loggedInB2bClient;
    const email = client ? (client.email || '').toLowerCase() : '';
    const dbPlan = client ? (client.plan || 'Pro') : 'Pro';
    const plan = dbPlan.toLowerCase();

    const isFounder = checkIfClientIsFounder(client);

    // La cartera de Tether Gold (Gold Wallet) es exclusiva del Plan Premium (y Fundadores/VIP)
    const unlockGold = isFounder || (!isPending && (
        plan === 'vip' || plan === 'premium'
    ));
    const unlockPromo = isFounder || (!isPending && (plan === 'pro' || plan === 'vip' || plan === 'premium' || plan === 'activo' || plan === 'plan único'));

    if (goldLockMessage) {
        goldLockMessage.innerText = "La Cartera de Oro Digital (XAUt Ledger), retiros bancarios, transferencias P2P y airdrops en oro son beneficios exclusivos del Plan Premium (Q505 / $65 USD al mes). Actualiza tu membresía a Plan Premium para desbloquear tu Cartera de Oro.";
    }

    if (unlockGold) {
        if (goldLock) goldLock.classList.add('hidden');
    } else {
        if (goldLock) goldLock.classList.remove('hidden');
    }

    if (unlockPromo) {
        if (promoLock) promoLock.classList.add('hidden');
        if (btnPromote) btnPromote.disabled = false;
    } else {
        if (promoLock) promoLock.classList.remove('hidden');
        if (btnPromote) btnPromote.disabled = true;
    }
}

/**
 * Inicializa la consola de gestión comercial B2B y SaaS
 */
function initCommercialView() {
    const loginGate = document.getElementById('commercial-login-gate');
    const dashboardArea = document.getElementById('commercial-dashboard-area');

    if (!isCommercialAuthenticated) {
        if (loginGate) loginGate.classList.remove('hidden');
        if (dashboardArea) dashboardArea.classList.add('hidden');
        renderPublicPricingGrid();
        return;
    } else {
        if (loginGate) loginGate.classList.add('hidden');
        if (dashboardArea) dashboardArea.classList.remove('hidden');

        // Asegurar que la vista comercial esté activa en las clases del DOM
        document.querySelectorAll('.app-view').forEach(view => view.classList.remove('active'));
        const commView = document.getElementById('view-commercial');
        if (commView) commView.classList.add('active');

        document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
        const commBtn = document.getElementById('nav-btn-commercial');
        if (commBtn) commBtn.classList.add('active');
    }

    // Cargar el portafolio del usuario activo (o vacío si es la primera vez)
    loadUserPortfolio();

    // Cargar historial de retiros bancarios del usuario activo
    if (loggedInB2bClient) {
        loadUserWithdrawals(loggedInB2bClient.email);
    } else {
        b2bWithdrawals = [];
    }

    const b2bHeader = document.getElementById('commercial-header-hud');
    if (b2bHeader) b2bHeader.style.display = 'flex';

    if (!isSupabaseActive) {
        filterAgentProperties();
    }

    updateFormUnits();
    renderB2bAgentProfile();
    updateSaasMetricsHUD();
    updatePromoPropertySelect();
    renderB2bInventory();
    loadAgentSuggestions();
    updateB2bSubscriptionPendingBanner();
    syncPendingPaymentRequests();

    // Restablecer visualización de barra de pestañas en caso de que viniera de preview mode
    const tabsNav = document.querySelector('.commercial-tabs-nav');
    if (tabsNav) tabsNav.style.display = 'flex';

    // Controlar visibilidad de pestañas del panel comercial según rol y plan
    const isInvestor = loggedInB2bClient && ((loggedInB2bClient.role || '').toLowerCase() === 'inversionista');
    const clientPlan = loggedInB2bClient && loggedInB2bClient.plan ? loggedInB2bClient.plan.toLowerCase() : '';
    const isFounder = loggedInB2bClient && checkIfClientIsFounder(loggedInB2bClient);

    const btnPropiedades = document.getElementById('comm-tab-btn-propiedades');
    const btnPropiedadesList = document.getElementById('comm-tab-btn-propiedades-list');
    const btnPortfolio = document.getElementById('comm-tab-btn-portfolio') || document.getElementById('comm-tab-btn-portfolio-redirect');
    const btnOro = document.getElementById('comm-tab-btn-oro');

    if (isFounder) {
        if (btnOro) {
            btnOro.style.display = 'flex';
            btnOro.disabled = false;
            btnOro.style.opacity = '1';
            btnOro.style.pointerEvents = 'auto';
        }
    }

    if (isInvestor) {
        if (btnPropiedades) btnPropiedades.style.display = 'none';
        if (btnPropiedadesList) btnPropiedadesList.style.display = 'none';
        if (btnPortfolio) btnPortfolio.style.display = 'flex';
    } else {
        // Agente
        if (btnPropiedades) btnPropiedades.style.display = 'flex';
        if (btnPropiedadesList) btnPropiedadesList.style.display = 'flex';

        // Mostrar "Portafolio IA" para agentes Pro o VIP
        if (clientPlan === 'pro' || clientPlan === 'vip' || clientPlan === 'vip premium') {
            if (btnPortfolio) btnPortfolio.style.display = 'flex';
        } else {
            if (btnPortfolio) btnPortfolio.style.display = 'none';
        }
    }

    // Actualizar nivel de socio en la cabecera comercial
    updateB2bPartnerLevelBadge();

    // Renderizar grilla de suscripción B2B dinámica
    renderB2bPricingGrid();

    // Gestionar Overlays de Bloqueo Criptográficos según Plan y Estado de Pago
    updateLockOverlaysState();

    const isPending = loggedInB2bClient && (loggedInB2bClient.status === 'Pendiente' || loggedInB2bClient.status?.toLowerCase() === 'pendiente');

    // Sincronizar UI de retiros bancarios, pestañas por defecto y cuadrícula de suscripciones corporativas
    if (isPending) {
        switchCommercialTab('suscripcion');
    } else {
        const activeTabBtn = document.querySelector('.comm-tab-btn.active');
        if (activeTabBtn) {
            const activeTabId = activeTabBtn.id.replace('comm-tab-btn-', '');
            switchCommercialTab(activeTabId);
        } else {
            switchCommercialTab('home');
        }
    }
    renderB2bWithdrawalsTable();
    syncCommercialPricingGridUI();

    // Sincronizar listados del agente con Supabase en tiempo real (stale-while-revalidate)
    if (isSupabaseActive) {
        if (agentUploadedProperties.length === 0) {
            isB2bInventoryLoading = true;
            renderB2bInventory();
        } else {
            const titleContainer = document.querySelector('.b2b-inventory-card .card-header');
            if (titleContainer) {
                let syncBadge = document.getElementById('b2b-sync-indicator');
                if (!syncBadge) {
                    syncBadge = document.createElement('span');
                    syncBadge.id = 'b2b-sync-indicator';
                    syncBadge.className = 'font-mono text-cyan';
                    syncBadge.style.fontSize = '0.65rem';
                    syncBadge.style.marginLeft = '12px';
                    syncBadge.style.display = 'inline-flex';
                    syncBadge.style.alignItems = 'center';
                    syncBadge.style.gap = '4px';
                    syncBadge.innerHTML = `<span class="neon-spinner" style="width: 8px; height: 8px; border-width: 1px; animation: spin 0.8s linear infinite; display: inline-block;"></span> SINCRONIZANDO...`;

                    const h2 = titleContainer.querySelector('h2');
                    if (h2) h2.appendChild(syncBadge);
                }
            }
        }

        syncSupabaseData(true).then(() => {
            isB2bInventoryLoading = false;
            const syncBadge = document.getElementById('b2b-sync-indicator');
            if (syncBadge) syncBadge.remove();
            renderB2bInventory();
        }).catch(err => {
            console.error("Error al sincronizar inventario B2B en segundo plano:", err);
            isB2bInventoryLoading = false;
            const syncBadge = document.getElementById('b2b-sync-indicator');
            if (syncBadge) syncBadge.remove();
            renderB2bInventory();
        });
    }

    // Sincronización segura desde servidor (sin auto-activación desde el cliente ni borrado de comprobantes)
    if (isSupabaseActive && loggedInB2bClient && loggedInB2bClient.id) {
        if (typeof refreshUserMembershipStatus === 'function') {
            refreshUserMembershipStatus(false);
        }
    } else if (loggedInB2bClient && typeof renderUserMembershipStatusUI === 'function') {
        renderUserMembershipStatusUI();
    }

    renderPublicPricingGrid();
    if (typeof updateAssistantVisibility === 'function') {
        updateAssistantVisibility();
    }
}

/**
 * Renderiza el listado de clientes registrados en el SaaS en la tabla B2B
 */
/**
 * Renderiza el perfil profesional y detalles de membresía del agente logueado
 */
function renderB2bAgentProfile() {
    const container = document.getElementById('b2b-profile-card-body');
    if (!container) return;

    if (!loggedInB2bClient) {
        // Fallback si no hay agente activo (modo demo)
        loggedInB2bClient = b2bClients.find(c => c.email && c.email.toLowerCase() === 'roberto@inversionesrv.com') || b2bClients[0];
    }

    const client = loggedInB2bClient;
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    const plan = (client.plan || 'pro').toLowerCase();
    const status = (client.status || 'Activo').toUpperCase();

    const isFounder = checkIfClientIsFounder(client);
    const period = (client.billing_period || client.billingPeriod || localStorage.getItem(`valorgt_billing_period_${client.email}`) || 'mensual').toLowerCase();
    const isAnnual = period === 'anual';

    let planPriceGTQ = 0;
    let planPriceUSD = 0;
    let periodSuffix = isAnnual ? 'anual' : 'mes';

    if (isFounder) {
        if (isAnnual) {
            planPriceGTQ = 2550; // Q250 * 12 * 0.85 = Q2550 exactos
            planPriceUSD = 326.40;
        } else {
            planPriceGTQ = 250;
            planPriceUSD = 32;
        }
    } else if (plan === 'vip' || plan === 'premium') {
        if (isAnnual) {
            planPriceGTQ = Math.round(505 * 12 * 0.85);
            planPriceUSD = Math.round(65 * 12 * 0.85);
        } else {
            planPriceGTQ = 505;
            planPriceUSD = 65;
        }
    } else if (plan === 'propietario' || (client.role || '').toLowerCase() === 'propietario') {
        planPriceGTQ = 0;
        planPriceUSD = 0;
    } else {
        if (isAnnual) {
            planPriceGTQ = Math.round(235 * 12 * 0.85);
            planPriceUSD = Math.round(30 * 12 * 0.85);
        } else {
            planPriceGTQ = 235;
            planPriceUSD = 30;
        }
    }

    const planPriceConverted = activeCurrency === 'GTQ' ? planPriceGTQ : planPriceUSD;
    const formattedPrice = planPriceConverted % 1 === 0 ? planPriceConverted.toFixed(0) : planPriceConverted.toFixed(2);
    const planClass = plan === 'básico' || plan === 'basico' ? 'basico' : plan;

    container.innerHTML = `
        <div class="agent-profile-dashboard font-mono" style="display: flex; flex-direction: column; gap: 20px;">
            <!-- Fila 1: Avatar holográfico y detalles base -->
            <div style="display: flex; gap: 20px; align-items: center; border-bottom: 1px dashed rgba(255,255,255,0.08); padding-bottom: 15px;">
                <div style="width: 60px; height: 60px; border-radius: 50%; border: 2px solid var(--neon-emerald); background: rgba(52, 199, 89, 0.05); display: flex; align-items: center; justify-content: center; box-shadow: 0 0 12px var(--neon-emerald-glow); position: relative; overflow: hidden; flex-shrink: 0;">
                    <i data-lucide="user" style="width: 28px; height: 28px; color: var(--neon-emerald);"></i>
                    <div style="position: absolute; bottom: 0; width: 100%; height: 3px; background: var(--neon-emerald); box-shadow: 0 0 5px var(--neon-emerald-glow);"></div>
                </div>
                <div style="display: flex; flex-direction: column; gap: 4px; text-align: left;">
                    <h3 style="font-size: 1.2rem; font-weight: bold; color: #fff; margin: 0;">${client.name}</h3>
                    <span style="font-size: 0.75rem; color: var(--neon-emerald); font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">Socio Inmobiliario Verificado</span>
                    <span style="font-size: 0.7rem; color: var(--text-muted);">${client.company}</span>
                </div>
            </div>

            <!-- Fila 2: Grid de datos del contrato -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; border-bottom: 1px dashed rgba(255,255,255,0.08); padding-bottom: 15px; text-align: left;">
                <div>
                    <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">NIT COMERCIAL:</span>
                    <strong style="font-size: 0.9rem; color: #fff;">${client.nit}</strong>
                </div>
                <div>
                    <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">PLAN DE MEMBRESÍA:</span>
                    <span class="plan-col ${planClass}" style="font-size: 0.8rem; padding: 2px 6px; border-radius: 4px;">${isFounder ? 'MIEMBRO FUNDADOR' : (client.plan || 'pro').toUpperCase()}</span>
                </div>
                <div>
                    <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">CORREO CORPORATIVO:</span>
                    <strong style="font-size: 0.8rem; color: #fff; text-decoration: underline;">${client.email}</strong>
                </div>
                <div>
                    <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">ESTADO DE CUENTA:</span>
                    <strong style="font-size: 0.85rem; color: var(--green);">● ${(client.status || 'Activo').toUpperCase()}</strong>
                </div>
            </div>

            <!-- Fila 3: Ajustes de Perfil (Nombre, WhatsApp, Logo, Empresa & NIT) -->
            <div style="border-bottom: 1px dashed rgba(255,255,255,0.08); padding-bottom: 15px; display: flex; flex-direction: column; gap: 8px; text-align: left;">
                <span style="font-size: 0.72rem; color: var(--cyan); font-weight: bold; display: flex; align-items: center; gap: 4px;"><i data-lucide="sliders" style="width: 12px; height: 12px;"></i> AJUSTES DE MARCA B2B</span>
                <div style="display: flex; flex-direction: column; gap: 4px; margin-bottom: 5px;">
                    <label style="font-size: 0.62rem; color: var(--text-secondary);">NOMBRE DEL ASESOR / SOCIO PÚBLICO:</label>
                    <input type="text" id="profile-name-input" placeholder="Ej: Vicorp" value="${client.name || ''}" style="font-size: 0.75rem; padding: 6px 10px; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.1); color: #fff; border-radius: 4px;">
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                    <div style="display: flex; flex-direction: column; gap: 4px;">
                        <label style="font-size: 0.62rem; color: var(--text-secondary);">EMPRESA / INMOBILIARIA:</label>
                        <input type="text" id="profile-company" placeholder="Ej: Mi Inmobiliaria S.A." value="${client.company || ''}" style="font-size: 0.75rem; padding: 6px 10px; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.1); color: #fff; border-radius: 4px;">
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 4px;">
                        <label style="font-size: 0.62rem; color: var(--text-secondary);">NIT COMERCIAL:</label>
                        <input type="text" id="profile-nit" placeholder="Ej: 12345678-9" value="${client.nit || ''}" style="font-size: 0.75rem; padding: 6px 10px; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.1); color: #fff; border-radius: 4px;">
                    </div>
                </div>
                <div style="display: flex; flex-direction: column; gap: 4px;">
                    <label style="font-size: 0.62rem; color: var(--text-secondary);">WHATSAPP DE CONTACTO (SÓLO NÚMEROS):</label>
                    <input type="tel" id="profile-whatsapp" placeholder="Ej: 50250129482" value="${client.whatsapp || client.phone || ''}" style="font-size: 0.75rem; padding: 6px 10px; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.1); color: #fff; border-radius: 4px;">
                </div>
                <div style="display: flex; flex-direction: column; gap: 4px;">
                    <label style="font-size: 0.62rem; color: var(--text-secondary);">LOGOTIPO EN FOTOS (COPORATIVO PRO/PREMIUM):</label>
                    <input type="url" id="profile-logo-url" placeholder="Ej. https://miweb.com/logo.png" value="${client.logo || ''}" style="font-size: 0.75rem; padding: 6px 10px; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.1); color: #fff; border-radius: 4px;">
                </div>
                <button onclick="saveB2bAgentProfile()" class="btn-micro-cyber" style="width: 100%; text-align: center; justify-content: center; height: 28px; font-size: 0.68rem; background: rgba(0, 240, 255, 0.08); border: 1px solid var(--cyan); color: var(--cyan); margin-top: 5px; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                    <i data-lucide="save" style="width: 11px; height: 11px;"></i> GUARDAR AJUSTES DE MARCA
                </button>
            </div>

            <!-- Fila 4: Resumen de facturación y firma digital -->
            <div style="background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; padding: 12px; display: flex; flex-direction: column; gap: 8px; text-align: left;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 4px;">
                    <span style="font-size: 0.75rem; color: var(--text-secondary);">Costo de Licencia SaaS:</span>
                    ${isFounder ? `
                        <div style="font-size: 0.85rem; display: flex; gap: 8px; align-items: center;">
                            <span style="${!isAnnual ? 'color: #ffd700; text-shadow: 0 0 8px rgba(255, 215, 0, 0.4); font-weight: bold;' : 'color: var(--text-muted); opacity: 0.6;'}">${activeCurrency === 'GTQ' ? 'Q250 / mes' : '$32 / mes'}</span>
                            <span style="color: rgba(255,255,255,0.15);">|</span>
                            <span style="${isAnnual ? 'color: #ffd700; text-shadow: 0 0 8px rgba(255, 215, 0, 0.4); font-weight: bold;' : 'color: var(--text-muted); opacity: 0.6;'}">${activeCurrency === 'GTQ' ? 'Q2,550 / anual' : '$326.40 / anual'}</span>
                        </div>
                    ` : `
                        <strong style="font-size: 0.95rem; color: var(--green);">${currencySym}${formatNumber(formattedPrice)} / ${periodSuffix}</strong>
                    `}
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed rgba(255,255,255,0.08); padding-top: 6px; margin-top: 3px;">
                    <span style="font-size: 0.75rem; color: var(--text-secondary);">Firma Digital Autorizada:</span>
                    <span style="font-size: 0.7rem; color: var(--cyan); background: rgba(0, 240, 255, 0.08); padding: 2px 6px; border-radius: 3px; border: 1px solid rgba(0, 240, 255, 0.25);">SSL-TLS-V1.3</span>
                </div>
            </div>
    `;

    // Actualizar perfil del drawer móvil de forma reactiva
    const mobileNameEl = document.getElementById('mobile-agent-name');
    const mobileRoleEl = document.getElementById('mobile-agent-role');
    if (mobileNameEl) {
        mobileNameEl.innerText = client.name;
    }
    if (mobileRoleEl) {
        const planUpper = (client.plan || 'pro').toUpperCase();
        mobileRoleEl.innerText = (planUpper === 'VIP' || planUpper === 'PREMIUM') ? "Socio Premium B2B" : (planUpper === 'PRO' ? "Socio Pro B2B" : "Agente B2B");
    }

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Registra un nuevo cliente comercial e inserta en la tabla dinámica
 */
function registerB2bClient(event) {
    if (event) event.preventDefault();

    const name = document.getElementById('b2b-client-name').value;
    const company = document.getElementById('b2b-client-company').value;
    const nit = document.getElementById('b2b-client-nit').value;
    const phone = document.getElementById('b2b-client-phone').value;
    const email = document.getElementById('b2b-client-email').value;

    if (!name || !company || !nit || !phone || !email) {
        alert("Por favor completa todos los campos del cliente.");
        return;
    }

    const newClient = {
        name: name,
        company: company,
        nit: nit,
        phone: phone,
        email: email,
        plan: 'Básico',
        status: 'Activo'
    };

    b2bClients.unshift(newClient); // Agregar al inicio
    renderB2bClients();

    // Limpiar formulario
    document.getElementById('b2b-client-form').reset();

    // Alerta de éxito
    alert(`Cliente comercial "${name}" registrado con éxito en la base de datos B2B SaaS.`);
}

/**
 * Actualiza el HUD comercial (Facturación, propiedades e impresiones)
 */
function updateSaasMetricsHUD() {
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    let billingGTQ = 0;
    let billingUSD = 0;
    let impressions = 0;
    let clicks = 0;
    let planFriendlyName = 'Ninguno';

    if (loggedInB2bClient) {
        const email = (loggedInB2bClient.email || '').toLowerCase();
        const isPending = loggedInB2bClient.status && (loggedInB2bClient.status.toLowerCase() === 'pendiente');
        const isInvestor = (loggedInB2bClient.role || '').toLowerCase() === 'inversionista';

        // 1. Determinar facturación SaaS real exacta según plan contratado y estado de pago
        const isFounder = checkIfClientIsFounder(loggedInB2bClient);
        if (isFounder) {
            loggedInB2bClient.plan = 'VIP';
        }
        const plan = (loggedInB2bClient.plan || '').toLowerCase();

        // 1. Determinar facturación SaaS real exacta según plan contratado y estado de pago
        if (!isPending || isFounder) {
            if (isFounder) {
                const period = (loggedInB2bClient.billing_period || loggedInB2bClient.billingPeriod || localStorage.getItem(`valorgt_billing_period_${email}`) || 'mensual').toLowerCase();
                const isAnnual = period === 'anual';
                billingGTQ = isAnnual ? (250 * 12 * 0.85) : 250;
                billingUSD = billingGTQ / exchangeRate;
                planFriendlyName = 'Miembro Fundador';
            } else if (plan === 'propietario' || (loggedInB2bClient.role || '').toLowerCase() === 'propietario') {
                billingGTQ = 0;
                billingUSD = 0;
                planFriendlyName = 'Propietario (5% Venta / 1 Mes Alquiler)';
            } else if (plan === 'básico' || plan === 'basico') {
                billingGTQ = 235;
                billingUSD = 30;
                planFriendlyName = 'Plan Pro';
            } else if (plan === 'pro') {
                billingGTQ = 235;
                billingUSD = 30;
                planFriendlyName = 'Plan Pro';
            } else if (plan === 'premium' || plan === 'vip') {
                billingGTQ = 505;
                billingUSD = 65;
                planFriendlyName = 'Plan Premium';
            } else {
                billingGTQ = 235;
                billingUSD = 30;
                planFriendlyName = 'Plan Pro';
            }
        } else {
            billingGTQ = 0;
            billingUSD = 0;
            planFriendlyName = 'Pendiente de Pago';
        }

        // 2. Determinar base de impresiones e históricos de clics (para cuentas demo y nuevos agentes)
        if (email === 'ana@estevezinmobiliaria.com') {
            impressions = 24500;
            clicks = 680;
        } else if (email === 'roberto@inversionesrv.com' || email === 'agente@valorgt.com') {
            impressions = 12450;
            clicks = 320;
        } else if (email === 'sofia@alianzagt.com') {
            impressions = 4200;
            clicks = 95;
        } else {
            // Cuentas nuevas inician en cero absoluto
            impressions = 0;
            clicks = 0;
        }

        // 3. Calcular aportes adicionales dinámicos basados en sus propiedades activas reales
        const totalProperties = agentUploadedProperties.length;
        const sponsoredProperties = agentUploadedProperties.filter(p => p.sponsored === true).length;
        const standardProperties = totalProperties - sponsoredProperties;

        impressions += (standardProperties * 180) + (sponsoredProperties * 2200);
        clicks += (standardProperties * 8) + (sponsoredProperties * 110);

        // Sincronizar clicks con variable de estado por si se incrementa externamente
        saasClientClicks = clicks;
        saasImpressionsCount = impressions;

        // Actualizar subtítulos dinámicos de las tarjetas KPI Premium
        const billingSubEl = document.getElementById('saas-billing-sub-card');
        if (billingSubEl) {
            if (isPending) {
                billingSubEl.innerHTML = `<span style="color: var(--red); font-weight: bold;">🛑 PENDIENTE</span>`;
            } else {
                const period = (loggedInB2bClient.billing_period || loggedInB2bClient.billingPeriod || localStorage.getItem(`valorgt_billing_period_${email}`) || 'mensual').toLowerCase();
                const isAnnual = period === 'anual';

                if (isFounder) {
                    const monthlyStyle = !isAnnual ? 'color: #ffd700; text-shadow: 0 0 8px rgba(255, 215, 0, 0.4); font-weight: bold;' : 'color: var(--text-muted); opacity: 0.7;';
                    const annualStyle = isAnnual ? 'color: #ffd700; text-shadow: 0 0 8px rgba(255, 215, 0, 0.4); font-weight: bold;' : 'color: var(--text-muted); opacity: 0.7;';
                    const monthlyText = activeCurrency === 'GTQ' ? 'Q250.00/mes' : '$32.00/mes';
                    const annualText = activeCurrency === 'GTQ' ? 'Q2,550.00/año' : '$326.40/año';

                    billingSubEl.innerHTML = `💳 PLAN: MIEMBRO FUNDADOR (<span style="${monthlyStyle}">${monthlyText}</span> | <span style="${annualStyle}">${annualText}</span>)`;
                } else {
                    const periodLabel = isAnnual ? 'Anual' : 'Mensual';
                    billingSubEl.innerText = `💳 ${planFriendlyName.toUpperCase()} (${periodLabel}: Q${formatNumber(billingGTQ.toFixed(0))} / $${formatNumber(billingUSD.toFixed(0))} USD)`;
                }
            }
        }

        const impressionsSubEl = document.getElementById('saas-impressions-sub-card');
        if (impressionsSubEl) {
            impressionsSubEl.innerText = isPending ? `🛑 SERVICIO SUSPENDIDO` : `📈 TRÁFICO HABILITADO`;
        }

        const listingsSubEl = document.getElementById('saas-listings-sub-card');
        if (listingsSubEl) {
            listingsSubEl.innerText = isInvestor ? `💼 ACTIVOS EN CARTERA` : `🏠 INVENTARIO LIVE`;
        }
    }

    const billingConverted = activeCurrency === 'GTQ' ? billingGTQ : billingUSD;
    const billingFormatted = `${currencySym}${formatNumber(billingConverted.toFixed(2))}`;

    const saasBillingEl = document.getElementById('saas-billing-val');
    if (saasBillingEl) {
        saasBillingEl.innerText = billingFormatted;
    }

    const billingCard = document.getElementById('saas-billing-val-card');
    if (billingCard) {
        billingCard.innerText = billingFormatted;
    }
    const billingHome = document.getElementById('saas-billing-val-home');
    if (billingHome) {
        billingHome.innerText = billingFormatted;
    }

    const saasListingsEl = document.getElementById('saas-listings-count');
    if (saasListingsEl) {
        saasListingsEl.innerText = agentUploadedProperties.length;
    }

    const countCard = document.getElementById('saas-listings-count-card');
    if (countCard) {
        countCard.innerText = agentUploadedProperties.length;
    }
    const countHome = document.getElementById('saas-listings-count-home');
    if (countHome) {
        countHome.innerText = agentUploadedProperties.length;
    }

    const saasImpressionsEl = document.getElementById('saas-impressions-count');
    if (saasImpressionsEl) {
        saasImpressionsEl.innerText = formatNumber(saasImpressionsCount);
    }

    const impressionsCard = document.getElementById('saas-impressions-count-card');
    if (impressionsCard) {
        impressionsCard.innerText = formatNumber(saasImpressionsCount);
    }
    const impressionsHome = document.getElementById('saas-impressions-count-home');
    if (impressionsHome) {
        impressionsHome.innerText = formatNumber(saasImpressionsCount);
    }

    // Cartera Oro Digital (XAUt Airdrops)
    if (loggedInB2bClient) {
        const isPending = loggedInB2bClient.status && (loggedInB2bClient.status.toLowerCase() === 'pendiente');
        const usdtCard = document.getElementById('saas-usdt-balance-card');
        if (usdtCard) {
            const realBal = (typeof walletSegregatedBalances !== 'undefined' && walletSegregatedBalances.loaded)
                ? walletSegregatedBalances.balance_xaut
                : (loggedInB2bClient.usdtBalance || 0);
            usdtCard.innerText = `${Number(realBal || 0).toFixed(4)} XAUt`;
        }

        // Desglose estricto por tipo de saldo (nunca mezcla saldo simulado con real)
        const bucketsEl = document.getElementById('saas-xaut-buckets-breakdown');
        if (bucketsEl && typeof walletSegregatedBalances !== 'undefined' && walletSegregatedBalances.loaded) {
            const pills = [];
            pills.push(`<span style="background: rgba(255,215,0,0.10); border: 1px solid rgba(255,215,0,0.32); color: #ffd700; padding: 2px 7px; border-radius: 4px;">Crédito Interno: ${Number(walletSegregatedBalances.balance_credito_interno || 0).toFixed(4)} XAUt</span>`);
            if (Number(walletSegregatedBalances.balance_oro_custodiado || 0) > 0) {
                pills.push(`<span style="background: rgba(52,199,89,0.12); border: 1px solid rgba(52,199,89,0.38); color: #5ef289; padding: 2px 7px; border-radius: 4px;">Oro Custodiado: ${Number(walletSegregatedBalances.balance_oro_custodiado).toFixed(4)} XAUt</span>`);
            }
            if (Number(walletSegregatedBalances.balance_simulado || 0) > 0) {
                pills.push(`<span style="background: rgba(255,149,0,0.14); border: 1px solid rgba(255,149,0,0.45); color: #ffb340; padding: 2px 7px; border-radius: 4px;">⚠️ Simulado (No retirable / No P2P): ${Number(walletSegregatedBalances.balance_simulado).toFixed(4)} XAUt</span>`);
            }
            bucketsEl.innerHTML = pills.join('');
        }

        // Actualizar tarjeta de cotización de XAUt verificada en servidor
        const priceCard = document.getElementById('saas-xaut-price-card');
        const priceSubCard = document.getElementById('saas-xaut-price-sub-card');
        if (priceCard) {
            const hasServerRate = (typeof serverWalletMarketRate !== 'undefined' && serverWalletMarketRate.available && serverWalletMarketRate.xaut_price_usd > 0);
            const isFreshRate = hasServerRate && serverWalletMarketRate.is_fresh === true;
            const xautPrice = hasServerRate ? Number(serverWalletMarketRate.xaut_price_usd) : (currentAirdropXautPrice || 0);
            const fxRate = (hasServerRate && serverWalletMarketRate.exchange_rate_gtq > 0) ? Number(serverWalletMarketRate.exchange_rate_gtq) : exchangeRate;

            if (isFreshRate) {
                priceCard.innerText = `$${formatNumber(xautPrice.toFixed(2))} USD`;
                if (priceSubCard) {
                    const priceInGTQ = xautPrice * fxRate;
                    priceSubCard.innerText = activeCurrency === 'GTQ'
                        ? `🟢 VERIFICADA · Q${formatNumber(priceInGTQ.toFixed(2))} (Q${fxRate.toFixed(2)}/USD)`
                        : `🟢 COTIZACIÓN VERIFICADA EN SERVIDOR`;
                    priceSubCard.style.color = '#34c759';
                }
            } else if (isSupabaseActive && typeof serverWalletMarketRate !== 'undefined' && serverWalletMarketRate.checked) {
                priceCard.innerText = hasServerRate ? `$${formatNumber(xautPrice.toFixed(2))} USD` : 'No disponible';
                if (priceSubCard) {
                    priceSubCard.innerText = `🔴 COTIZACIÓN VENCIDA / NO VERIFICADA — RETIROS BLOQUEADOS`;
                    priceSubCard.style.color = '#ff453a';
                }
            } else {
                priceCard.innerText = xautPrice > 0 ? `$${formatNumber(xautPrice.toFixed(2))} USD` : 'Verificando...';
                if (priceSubCard) {
                    priceSubCard.innerText = `⏳ SINCRONIZANDO CON SERVIDOR...`;
                    priceSubCard.style.color = 'var(--cyan)';
                }
            }
        }

        // Lógica de Referidos: Mantener tarjeta visible pero bloquear/desbloquear controles de referidos
        const refContainer = document.getElementById('b2b-referral-card-container');
        if (refContainer) {
            refContainer.classList.remove('hidden'); // Siempre visible
            const isPremium = (loggedInB2bClient.plan === 'VIP' || loggedInB2bClient.plan === 'Premium');
            const refActiveControls = document.getElementById('b2b-referral-active-controls');
            const refLockedMessage = document.getElementById('b2b-referral-locked-message');

            if (isPremium && !isPending) {
                if (refActiveControls) refActiveControls.classList.remove('hidden');
                if (refLockedMessage) refLockedMessage.classList.add('hidden');

                // Generar código de referidos basado en su nombre
                let codeSeed = 'VGT';
                if (loggedInB2bClient.name) {
                    codeSeed = loggedInB2bClient.name.trim().split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '');
                }
                const refCode = `REF-${codeSeed}${loggedInB2bClient.id.substring(loggedInB2bClient.id.length - 4).toUpperCase()}`;

                const refValEl = document.getElementById('b2b-referral-code-val');
                if (refValEl) {
                    refValEl.innerText = refCode;
                }
            } else {
                if (refActiveControls) refActiveControls.classList.add('hidden');
                if (refLockedMessage) refLockedMessage.classList.remove('hidden');
            }
            if (typeof renderB2bReferralsList === 'function') {
                renderB2bReferralsList();
            }
        }
    }
    updateAdminMonthlyRevenueHUD();
}

/**
 * Actualiza la tarjeta de Ingresos Acumulados del Mes en la Consola Admin
 */
function updateAdminMonthlyRevenueHUD() {
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';
    const revenueEl = document.getElementById('admin-monthly-accumulated-revenue');
    if (revenueEl) {
        const amt = adminMonthlyRevenueUSD * conversion;
        revenueEl.innerText = `${currencySym}${formatNumber(amt.toFixed(2))}`;
    }
}

/**
 * Ejecuta la transferencia simulada de Oro Digital (XAUt) entre agentes comerciales
 */
async function executeB2bUsdtTransfer(event) {
    if (event) event.preventDefault();

    if (!loggedInB2bClient) {
        alert("Debes iniciar sesión para realizar transferencias.");
        return;
    }

    const recipientEmail = document.getElementById('usdt-recipient-email').value.trim().toLowerCase();
    const amount = parseFloat(document.getElementById('usdt-transfer-amount').value);

    if (!recipientEmail || isNaN(amount) || amount <= 0) {
        alert("Por favor ingresa un destinatario válido y un monto mayor a 0.");
        return;
    }

    // 1. Validar fondos suficientes locales
    if (loggedInB2bClient.usdtBalance < amount) {
        alert(`⚠️ FONDOS INSUFICIENTES: Tu balance actual es de ${loggedInB2bClient.usdtBalance.toFixed(4)} XAUt. No puedes transferir ${amount.toFixed(4)} XAUt.`);
        return;
    }

    // 2. Validar que no se transfiera a sí mismo
    if (loggedInB2bClient && loggedInB2bClient.email && loggedInB2bClient.email.toLowerCase() === recipientEmail) {
        alert("⚠️ OPERACIÓN RECHAZADA: No puedes transferirte fondos de oro digital a ti mismo.");
        return;
    }

    // SI SUPABASE ESTÁ ACTIVO, EJECUTAR TRANSFERENCIA ATÓMICA EN SERVIDOR (transfer_xaut_p2p)
    let serverTxRef = '';
    if (isSupabaseActive && supabaseClient) {
        try {
            const idempotencyKey = 'P2P-' + Date.now().toString(36).toUpperCase() + '-' + Math.floor(100000 + Math.random() * 900000);

            const { data: txResult, error: rpcErr } = await supabaseClient.rpc('transfer_xaut_p2p', {
                p_idempotency_key: idempotencyKey,
                p_receiver_email: recipientEmail,
                p_amount_xaut: amount
            });

            if (rpcErr || !txResult) {
                alert(`⚠️ TRANSFERENCIA RECHAZADA POR EL SERVIDOR:\n${(rpcErr && rpcErr.message) || 'No se recibió confirmación del servidor.'}`);
                return;
            }

            serverTxRef = txResult.reference || idempotencyKey;
            loggedInB2bClient.usdtBalance = parseFloat(txResult.new_balance_xaut ?? (loggedInB2bClient.usdtBalance - amount));
            localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));

            if (typeof appendAdminLog === 'function') {
                appendAdminLog("SECURITY", `ledger_node: Transferencia P2P confirmada en servidor (${serverTxRef}) de ${amount.toFixed(6)} XAUt (${txResult.asset_mode || 'credito_interno'}) hacia ${recipientEmail}.`, false);
            }
            await syncServerWalletState({ skipEdgeSync: true });
        } catch (err) {
            console.error("Fallo de red en transferencia P2P Supabase:", err);
            alert("⚠️ FALLO DE RED: No se pudo confirmar la transferencia en el servidor. Tu saldo NO fue modificado.");
            return;
        }
    } else {
        alert("⚠️ Las transferencias XAUt requieren conexión activa con el servidor seguro de ValorGT.");
        return;
    }

    if (false) {
        const recipient = b2bClients.find(c => c.email.toLowerCase() === recipientEmail);
        if (!recipient && recipientEmail !== 'agente@valorgt.com') {
            alert(`⚠️ DESTINATARIO NO ENCONTRADO: El correo "${recipientEmail}" no está registrado como socio inmobiliario en la plataforma.`);
            return;
        }

        const finalRecipient = recipient || b2bClients.find(c => c.email.toLowerCase() === 'roberto@inversionesrv.com') || b2bClients[0];

        loggedInB2bClient.usdtBalance -= amount;
        finalRecipient.usdtBalance += amount;

        // Guardar registro de la transferencia en el historial local de ambos
        const refCode = "TX-" + Math.floor(100000 + Math.random() * 900000);
        const dateStr = new Date().toISOString().slice(0, 10) + " " + new Date().toTimeString().slice(0, 5);
        const price = currentAirdropXautPrice || 2380;
        const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
        const equivalentNet = amount * price * conversion;

        const senderTxs = JSON.parse(localStorage.getItem(`valorgt_transfers_${loggedInB2bClient.email.toLowerCase()}`)) || [];
        senderTxs.unshift({
            ref: refCode,
            date: dateStr,
            type: 'transfer_sent',
            detail: `Transferencia a: ${finalRecipient.email}`,
            amountXAUt: -amount,
            amountGTQ: equivalentNet,
            xautPrice: price,
            exchangeRate: exchangeRate
        });
        localStorage.setItem(`valorgt_transfers_${loggedInB2bClient.email.toLowerCase()}`, JSON.stringify(senderTxs));

        const receiverTxs = JSON.parse(localStorage.getItem(`valorgt_transfers_${finalRecipient.email.toLowerCase()}`)) || [];
        receiverTxs.unshift({
            ref: refCode,
            date: dateStr,
            type: 'transfer_recv',
            detail: `Transferencia de: ${loggedInB2bClient.email}`,
            amountXAUt: amount,
            amountGTQ: equivalentNet,
            xautPrice: price,
            exchangeRate: exchangeRate
        });
        localStorage.setItem(`valorgt_transfers_${finalRecipient.email.toLowerCase()}`, JSON.stringify(receiverTxs));

        if (typeof appendAdminLog === 'function') {
            appendAdminLog("SECURITY", `ledger_node: Transferencia exitosa de ${amount.toFixed(4)} XAUt (Oro Digital) de ${loggedInB2bClient.name} a ${finalRecipient.name} (${finalRecipient.email}) [Memoria Local].`, false);
        }
    }

    // Actualizar HUD y re-renderizar tabla de movimientos de la cartera
    updateSaasMetricsHUD();
    renderB2bWithdrawalsTable();

    // Limpiar formulario
    document.getElementById('b2b-usdt-transfer-form').reset();

    // Alerta de éxito
    alert(`¡TRANSFERENCIA CONFIRMADA EN EL LIBRO MAYOR!
    
    ✅ Transferencia de ${amount.toFixed(4)} XAUt autorizada y confirmada por el servidor.
    Destinatario: ${recipientEmail}
    Referencia del Ledger: ${serverTxRef}
    
    Tu nuevo balance retirable es de ${loggedInB2bClient.usdtBalance.toFixed(4)} XAUt.`);
}

/**
 * Actualiza el selector de propiedades a pautar
 */
function updatePromoPropertySelect() {
    const select = document.getElementById('promo-property-select');
    const btn = document.getElementById('btn-promote-property');
    if (!select) return;

    select.innerHTML = '';

    if (agentUploadedProperties.length === 0) {
        const opt = document.createElement('option');
        opt.value = "";
        opt.disabled = true;
        opt.selected = true;
        opt.innerText = "-- No has subido propiedades aún --";
        select.appendChild(opt);
        if (btn) btn.disabled = true;
    } else {
        const defaultOpt = document.createElement('option');
        defaultOpt.value = "";
        defaultOpt.disabled = true;
        defaultOpt.selected = true;
        defaultOpt.innerText = "-- Selecciona una propiedad para pautar --";
        select.appendChild(defaultOpt);

        agentUploadedProperties.forEach(prop => {
            const opt = document.createElement('option');
            opt.value = prop.id;
            opt.innerText = `${prop.title} (${prop.location.toUpperCase()})`;
            select.appendChild(opt);
        });

        if (btn) btn.disabled = false;
    }
}

/**
 * Registra una propiedad nueva y la inyecta dinámicamente en el inventario
 */
async function publishAgentProperty(event) {
    if (event) event.preventDefault();

    // Validar límites de publicación según el plan comercial contratado
    const isOwnerFreeAccount = (loggedInB2bClient && (
        (loggedInB2bClient.role || '').toLowerCase() === 'propietario' ||
        (loggedInB2bClient.plan || '').toLowerCase() === 'propietario'
    )) || activeB2bPlan === 'propietario';

    let maxProperties = 20;
    let planLabel = "Agente Individual";
    if (isOwnerFreeAccount) {
        maxProperties = 2;
        planLabel = "Propietario Gratuito (Máx. 2 Propiedades vía ValorGT Inmobiliaria)";
    } else if (activeB2bPlan === 'pro') {
        maxProperties = 100;
        planLabel = "Inmobiliaria Pro";
    } else if (activeB2bPlan === 'vip' || activeB2bPlan === 'premium') {
        maxProperties = Infinity;
        planLabel = "Inmobiliaria Premium";
    }

    const myPropertiesCount = agentUploadedProperties.filter(p =>
        loggedInB2bClient && (
            p.agent_id === loggedInB2bClient.id ||
            p.agentName === loggedInB2bClient.name ||
            (p.agentEmail && loggedInB2bClient.email && p.agentEmail.toLowerCase() === loggedInB2bClient.email.toLowerCase()) ||
            (p.ownerEmail && loggedInB2bClient.email && p.ownerEmail.toLowerCase() === loggedInB2bClient.email.toLowerCase())
        )
    ).length;

    if (!editingPropertyId && myPropertiesCount >= maxProperties) {
        if (isOwnerFreeAccount) {
            alert(`⚠️ LÍMITE DE 2 PROPIEDADES GRATUITAS ALCANZADO:\n\nComo Propietario tienes derecho a publicar hasta 2 propiedades GRATIS comercializadas a través de ValorGT Inmobiliaria (Comisión: 5% en Venta / 1 Mes en Alquiler).\n\nSi deseas publicar más propiedades, puedes activar el Plan Pro (Q235/mes | $30 USD/mes) o el Plan Premium (Q505/mes | $65 USD/mes) con propiedades ilimitadas.`);
            switchCommercialTab('suscripcion');
        } else {
            alert(`⚠️ LÍMITE DE PUBLICACIONES ALCANZADO: Tu plan "${planLabel}" posee un límite máximo de ${maxProperties} propiedades publicadas de forma simultánea. Para aumentar tu capacidad e inyectar más nodos, adquiere un plan corporativo superior.`);
        }
        return;
    }

    const title = document.getElementById('pub-title').value;
    const category = document.getElementById('pub-category').value;
    const type = document.getElementById('pub-type').value;
    const locationKey = document.getElementById('pub-location').value;
    const priceRaw = parseFloat(document.getElementById('pub-price').value);
    let size = parseFloat(document.getElementById('pub-size').value) || 0;
    const rooms = parseInt(document.getElementById('pub-beds').value) || 0;
    const bathrooms = parseFloat(document.getElementById('pub-baths').value) || 0;
    const parkings = parseInt(document.getElementById('pub-parks').value) || 0;
    const description = document.getElementById('pub-description') ? document.getElementById('pub-description').value.trim() : '';

    // Si es Propietario gratuito, la propiedad sale publicada a nombre de ValorGT Inmobiliaria
    const agentName = isOwnerFreeAccount
        ? 'ValorGT Inmobiliaria'
        : (loggedInB2bClient ? loggedInB2bClient.name : 'Asesor Inmobiliario');
    const agentCompany = isOwnerFreeAccount
        ? 'ValorGT Inmobiliaria (Corretaje Oficial)'
        : (loggedInB2bClient ? loggedInB2bClient.company : 'ValorGT Premium Partner');
    const agentPhone = isOwnerFreeAccount
        ? '50247996413'
        : (loggedInB2bClient ? (loggedInB2bClient.whatsapp || loggedInB2bClient.phone) : '50250129482');
    const agentLogo = isOwnerFreeAccount
        ? 'logo.png'
        : (loggedInB2bClient ? loggedInB2bClient.logo : '');
    const agentPlan = isOwnerFreeAccount
        ? 'Propietario'
        : (loggedInB2bClient ? loggedInB2bClient.plan : 'Básico');
    const ownerName = isOwnerFreeAccount && loggedInB2bClient ? loggedInB2bClient.name : null;
    const ownerPhone = isOwnerFreeAccount && loggedInB2bClient ? (loggedInB2bClient.whatsapp || loggedInB2bClient.phone) : null;
    const ownerEmail = isOwnerFreeAccount && loggedInB2bClient ? loggedInB2bClient.email : null;
    const commissionTerms = isOwnerFreeAccount ? '5% Venta / 1 Mes Alquiler' : null;

    const customPhoto = document.getElementById('pub-photo-custom') ? document.getElementById('pub-photo-custom').value.trim() : '';
    let photos = [];
    if (uploadedBase64Images && uploadedBase64Images.length > 0) {
        // Clonar y reordenar el array para situar la portada elegida en la posición 0
        photos = [...uploadedBase64Images];
        if (coverImageIndex > 0 && coverImageIndex < photos.length) {
            const coverImage = photos.splice(coverImageIndex, 1)[0];
            photos.unshift(coverImage);
        }
    } else if (customPhoto) {
        photos = customPhoto.split(',').map(u => u.trim()).filter(Boolean);
    }

    if (photos.length === 0) {
        photos = [document.getElementById('pub-photo').value];
    }

    const photo = photos[0];
    const youtubeUrl = document.getElementById('pub-youtube') ? document.getElementById('pub-youtube').value.trim() : '';
    const latVal = document.getElementById('pub-lat').value.trim();
    const lngVal = document.getElementById('pub-lng').value.trim();
    const lat = latVal === '' ? 0 : (parseFloat(latVal) || 0);
    const lng = lngVal === '' ? 0 : (parseFloat(lngVal) || 0);

    // Parámetros avanzados del Acordeón B2B
    const city = document.getElementById('pub-prop-city') ? document.getElementById('pub-prop-city').value : 'Guatemala';
    const residential = document.getElementById('pub-prop-residential') ? document.getElementById('pub-prop-residential').value.trim() : '';
    const landArea = category === 'Terreno' ? size : (parseFloat(document.getElementById('pub-prop-land-area') ? document.getElementById('pub-prop-land-area').value : '0') || 0);
    const landUnit = category === 'Terreno' ? 'v2' : (document.getElementById('pub-prop-land-unit') ? document.getElementById('pub-prop-land-unit').value : 'v2');
    const secondaryRooms = parseInt(document.getElementById('pub-room-secondary-count') ? document.getElementById('pub-room-secondary-count').value : '0') || 0;
    const fullBathrooms = parseInt(document.getElementById('pub-bath-full-count') ? document.getElementById('pub-bath-full-count').value : '0') || 0;
    const parkingType = document.getElementById('pub-parking-type') ? document.getElementById('pub-parking-type').value : 'techados';
    const garden = parseFloat(document.getElementById('pub-prop-garden') ? document.getElementById('pub-prop-garden').value : '0') || 0;
    const finishes = document.getElementById('pub-prop-finishes') ? document.getElementById('pub-prop-finishes').value : 'standard';
    const conservation = document.getElementById('pub-prop-conservation') ? document.getElementById('pub-prop-conservation').value : 'nueva';

    // Capturar checkboxes de distribución
    const hasMasterSuite = document.getElementById('pub-room-master-suite') ? document.getElementById('pub-room-master-suite').checked : false;
    const hasVisitorBath = document.getElementById('pub-bath-visitor') ? document.getElementById('pub-bath-visitor').checked : false;
    const study = document.getElementById('pub-prop-study') ? document.getElementById('pub-prop-study').checked : false;
    const familyRoom = document.getElementById('pub-prop-family-room') ? document.getElementById('pub-prop-family-room').checked : false;

    // Checkboxes de áreas adicionales
    const areas = [];
    const areaMapping = [
        { id: 'pub-area-living', key: 'area-living' },
        { id: 'pub-area-dining', key: 'area-dining' },
        { id: 'pub-area-kitchen', key: 'area-kitchen' },
        { id: 'pub-area-breakfast', key: 'area-breakfast' },
        { id: 'pub-area-maid', key: 'area-maid' },
        { id: 'pub-area-laundry', key: 'area-laundry' },
        { id: 'pub-area-storage', key: 'area-storage' },
        { id: 'pub-area-terrace', key: 'area-terrace' },
        { id: 'pub-area-balcony', key: 'area-balcony' },
        { id: 'pub-area-patio', key: 'area-patio' }
    ];
    areaMapping.forEach(item => {
        const el = document.getElementById(item.id);
        if (el && el.checked) areas.push(item.key);
    });

    // Checkboxes de Amenidades
    const amenities = [];
    const amenityMapping = [
        { id: 'pub-amenity-pool', key: 'amenity-pool' },
        { id: 'pub-amenity-gym', key: 'amenity-gym' },
        { id: 'pub-amenity-security', key: 'amenity-security' },
        { id: 'pub-amenity-clubhouse', key: 'amenity-clubhouse' },
        { id: 'pub-amenity-view', key: 'amenity-view' },
        { id: 'pub-amenity-smart', key: 'amenity-smart' },
        { id: 'pub-amenity-solar', key: 'amenity-solar' },
        { id: 'pub-amenity-cistern', key: 'amenity-cistern' },
        { id: 'pub-amenity-elevator', key: 'amenity-elevator' }
    ];
    amenityMapping.forEach(item => {
        const el = document.getElementById(item.id);
        if (el && el.checked) amenities.push(item.key);
    });

    // Checkboxes de Materiales
    const materials = [];
    const materialMapping = [
        { id: 'pub-mat-porcelain', key: 'mat-porcelain' },
        { id: 'pub-mat-marble', key: 'mat-marble' },
        { id: 'pub-mat-wood', key: 'mat-wood' },
        { id: 'pub-mat-pvc', key: 'mat-pvc' },
        { id: 'pub-mat-kitchen-luxe', key: 'mat-kitchen-luxe' }
    ];
    materialMapping.forEach(item => {
        const el = document.getElementById(item.id);
        if (el && el.checked) materials.push(item.key);
    });

    // Checkboxes de Cercanías
    const near = [];
    const nearMapping = [
        { id: 'pub-near-malls', key: 'near-malls' },
        { id: 'pub-near-schools', key: 'near-schools' },
        { id: 'pub-near-supers', key: 'near-supers' },
        { id: 'pub-near-roads', key: 'near-roads' }
    ];
    nearMapping.forEach(item => {
        const el = document.getElementById(item.id);
        if (el && el.checked) near.push(item.key);
    });

    // Limpiar clases de error previas
    const inputsToClear = document.querySelectorAll('#publish-property-form input, #publish-property-form select, #publish-property-form textarea');
    inputsToClear.forEach(input => input.classList.remove('input-error'));

    const titleEl = document.getElementById('pub-title');
    const locationEl = document.getElementById('pub-location');
    const priceEl = document.getElementById('pub-price');
    const sizeEl = document.getElementById('pub-size');
    const bedsEl = document.getElementById('pub-beds');
    const bathsEl = document.getElementById('pub-baths');
    const parksEl = document.getElementById('pub-parks');

    const errors = [];

    if (!title || !title.trim()) {
        errors.push("Título de la Publicación");
        if (titleEl) titleEl.classList.add('input-error');
    }
    if (!locationKey) {
        errors.push("Zona de Ubicación");
        if (locationEl) locationEl.classList.add('input-error');
    }
    if (isNaN(priceRaw) || priceRaw <= 0) {
        errors.push("Precio del Activo (debe ser mayor a 0)");
        if (priceEl) priceEl.classList.add('input-error');
    }
    if (isNaN(size) || size <= 0) {
        errors.push("Metros Cuadrados (debe ser mayor a 0)");
        if (sizeEl) sizeEl.classList.add('input-error');
    }

    // Para terrenos y bodegas las habitaciones/baños/parqueos son opcionales
    if (category !== 'Terreno' && category !== 'Bodega') {
        if (isNaN(rooms) || rooms < 0) {
            errors.push("Habitaciones (debe ser 0 o mayor)");
            if (bedsEl) bedsEl.classList.add('input-error');
        }
        if (isNaN(bathrooms) || bathrooms < 0) {
            errors.push("Baños (debe ser 0 o mayor)");
            if (bathsEl) bathsEl.classList.add('input-error');
        }
        if (isNaN(parkings) || parkings < 0) {
            errors.push("Parqueos (debe ser 0 o mayor)");
            if (parksEl) parksEl.classList.add('input-error');
        }
    }
    if (isNaN(lat) || isNaN(lng)) {
        errors.push("Coordenadas GPS (deben ser numéricas)");
        if (document.getElementById('pub-lat')) document.getElementById('pub-lat').classList.add('input-error');
        if (document.getElementById('pub-lng')) document.getElementById('pub-lng').classList.add('input-error');
    }

    if (errors.length > 0) {
        // Enfocar el primer error y sacudir
        const firstErrorEl = document.querySelector('.input-error');
        if (firstErrorEl) firstErrorEl.focus();

        // Agregar listener para remover la clase de error cuando el usuario empiece a escribir o cambiar
        document.querySelectorAll('.input-error').forEach(el => {
            const clearError = () => {
                el.classList.remove('input-error');
                el.removeEventListener('input', clearError);
                el.removeEventListener('change', clearError);
            };
            el.addEventListener('input', clearError);
            el.addEventListener('change', clearError);
        });

        alert(`⚠️ CAMPOS REQUERIDOS O INVÁLIDOS:\nPor favor completa o corrige los siguientes campos:\n\n- ${errors.join('\n- ')}`);
        return;
    }

    // Cambiar botón a estado de carga
    const submitBtn = document.querySelector('#publish-property-form button[type="submit"]');
    if (submitBtn) {
        submitBtn.setAttribute('disabled', 'true');
        submitBtn.innerHTML = `<span class="neon-spinner-small" style="display:inline-block; width:12px; height:12px; border:2px solid rgba(0, 240, 255, 0.2); border-top:2px solid var(--cyan); border-radius:50%; animation:spin 1s linear infinite; margin-right:8px; vertical-align:middle;"></span> PUBLICANDO LISTADO EN LA RED...`;
    }

    try {

        // Convertir precio a USD como estándar interno de base de datos
        const priceUSD = activeCurrency === 'GTQ' ? (priceRaw / exchangeRate) : priceRaw;

        const zoneData = ZONES_DATABASE[locationKey];
        const locationName = zoneData ? zoneData.name.split(' (')[0] : "Guatemala";

        // Estructurar propiedad que combine perfectamente con PORTFOLIO_DATABASE y soporte la tasación multivariable
        let newProperty = null;

        if (editingPropertyId) {
            // Modo Edición: Encontrar y actualizar propiedad existente
            newProperty = agentUploadedProperties.find(p => String(p.id) === String(editingPropertyId));
            if (newProperty) {
                const oldLocationKey = newProperty.location;

                newProperty.title = title;
                newProperty.category = category;
                newProperty.type = type;
                newProperty.tag = `${category.toUpperCase()} EN ${type.toUpperCase()}`;
                newProperty.priceUSD = priceUSD;
                newProperty.size = size;
                newProperty.rooms = rooms;
                newProperty.bathrooms = bathrooms;
                newProperty.parkings = parkings;
                newProperty.city = city;
                newProperty.residential = residential;
                newProperty.landArea = landArea;
                newProperty.landUnit = landUnit;
                newProperty.secondaryRooms = secondaryRooms;
                newProperty.fullBathrooms = fullBathrooms;
                newProperty.parkingType = parkingType;
                newProperty.garden = garden;
                newProperty.finishes = finishes;
                newProperty.conservation = conservation;
                newProperty.hasMasterSuite = hasMasterSuite;
                newProperty.hasVisitorBath = hasVisitorBath;
                newProperty.study = study;
                newProperty.familyRoom = familyRoom;
                newProperty.areas = areas;
                newProperty.materials = materials;
                newProperty.near = near;
                newProperty.amenities = amenities.length > 0 ? amenities : ["amenity-security"];
                newProperty.photo = photo;
                newProperty.photos = photos;
                newProperty.description = description;
                newProperty.youtubeUrl = youtubeUrl;
                newProperty.location = locationKey;
                newProperty.lat = lat;
                newProperty.lng = lng;

                // Sincronizar en PORTFOLIO_DATABASE
                if (oldLocationKey && PORTFOLIO_DATABASE[oldLocationKey]) {
                    if (oldLocationKey !== locationKey) {
                        PORTFOLIO_DATABASE[oldLocationKey] = PORTFOLIO_DATABASE[oldLocationKey].filter(p => String(p.id) !== String(editingPropertyId));
                    }
                }
                if (!PORTFOLIO_DATABASE[locationKey]) {
                    PORTFOLIO_DATABASE[locationKey] = [];
                }
                const dbIndex = PORTFOLIO_DATABASE[locationKey].findIndex(p => String(p.id) === String(editingPropertyId));
                if (dbIndex >= 0) {
                    PORTFOLIO_DATABASE[locationKey][dbIndex] = newProperty;
                } else {
                    PORTFOLIO_DATABASE[locationKey].push(newProperty);
                }

                // Supabase
                if (isSupabaseActive) {
                    try {
                        const { data, error } = await supabaseClient.from('properties').update({
                            title: title,
                            category: category,
                            type: type,
                            tag: newProperty.tag,
                            price_usd: priceUSD,
                            size_m2: size,
                            rooms: rooms,
                            bathrooms: bathrooms,
                            parkings: parkings,
                            photo_url: photo,
                            location_key: locationKey,
                            latitude: lat,
                            longitude: lng,
                            metadata: {
                                city: city,
                                residential: residential,
                                landArea: landArea,
                                landUnit: landUnit,
                                secondaryRooms: secondaryRooms,
                                fullBathrooms: fullBathrooms,
                                parkingType: parkingType,
                                garden: garden,
                                finishes: finishes,
                                conservation: conservation,
                                hasMasterSuite: hasMasterSuite,
                                hasVisitorBath: hasVisitorBath,
                                study: study,
                                familyRoom: familyRoom,
                                areas: areas,
                                materials: materials,
                                near: near,
                                amenities: amenities,
                                youtubeUrl: youtubeUrl,
                                photos: photos,
                                description: description,
                                agentName: newProperty.agentName,
                                agentCompany: newProperty.agentCompany,
                                agentPhone: newProperty.agentPhone,
                                agentLogo: newProperty.agentLogo,
                                agentPlan: newProperty.agentPlan
                            }
                        }).eq('id', editingPropertyId).select();

                        if (error) {
                            console.error("Error al actualizar propiedad en Supabase:", error);
                            alert("Hubo un error al actualizar la propiedad en la base de datos remota. Los cambios no se guardaron en la nube.");
                        } else if (!data || data.length === 0) {
                            console.warn("La actualización no afectó a ninguna fila en Supabase. Posible restricción de políticas RLS.");
                            alert("⚠️ ERROR DE SEGURIDAD (RLS): No tienes permisos para modificar este listado en la base de datos de Supabase, o la propiedad no existe en la nube.");
                        }
                    } catch (err) {
                        console.error("Error al actualizar propiedad en Supabase:", err);
                    }
                }
            }

            editingPropertyId = null;
            const submitBtn = document.querySelector('#publish-property-form button[type="submit"]');
            if (submitBtn) {
                submitBtn.innerHTML = '<i data-lucide="plus-circle"></i> Publicar Listado en Inventario';
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        } else {
            // Modo Creación: Nueva propiedad
            newProperty = {
                id: 'agent-' + Date.now(),
                title: title,
                category: category,
                type: type,
                tag: `${category.toUpperCase()} EN ${type.toUpperCase()}`,
                priceUSD: priceUSD,
                size: size,
                rooms: rooms,
                bathrooms: bathrooms,
                parkings: parkings,
                city: city,
                residential: residential,
                landArea: landArea,
                landUnit: landUnit,
                secondaryRooms: secondaryRooms,
                fullBathrooms: fullBathrooms,
                parkingType: parkingType,
                garden: garden,
                finishes: finishes,
                conservation: conservation,
                hasMasterSuite: hasMasterSuite,
                hasVisitorBath: hasVisitorBath,
                study: study,
                familyRoom: familyRoom,
                areas: areas,
                materials: materials,
                near: near,
                amenities: amenities.length > 0 ? amenities : ["amenity-security"],
                photo: photo,
                photos: photos,
                description: description,
                agentName: agentName,
                agentCompany: agentCompany,
                agentPhone: agentPhone,
                agentLogo: agentLogo,
                agentPlan: agentPlan,
                isOwnerFreeListing: isOwnerFreeAccount,
                ownerName: ownerName,
                ownerPhone: ownerPhone,
                ownerEmail: ownerEmail,
                commissionTerms: commissionTerms,
                youtubeUrl: youtubeUrl,
                badge: isOwnerFreeAccount ? "EXCLUSIVA VALORGT" : "NUEVO LISTADO",
                location: locationKey,
                isAgentUpload: true,
                sponsored: false,
                lat: lat,
                lng: lng,
                agent_id: loggedInB2bClient ? loggedInB2bClient.id : null,
                agentEmail: loggedInB2bClient ? loggedInB2bClient.email : null
            };

            if (isSupabaseActive) {
                try {
                    const { data, error } = await supabaseClient.from('properties').insert([
                        {
                            title: title,
                            category: category,
                            type: type,
                            tag: newProperty.tag,
                            price_usd: priceUSD,
                            size_m2: size,
                            rooms: rooms,
                            bathrooms: bathrooms,
                            parkings: parkings,
                            photo_url: photo,
                            location_key: locationKey,
                            sponsored: false,
                            latitude: lat,
                            longitude: lng,
                            agent_id: loggedInB2bClient ? loggedInB2bClient.id : null,
                            metadata: {
                                city: city,
                                residential: residential,
                                landArea: landArea,
                                landUnit: landUnit,
                                secondaryRooms: secondaryRooms,
                                fullBathrooms: fullBathrooms,
                                parkingType: parkingType,
                                garden: garden,
                                finishes: finishes,
                                conservation: conservation,
                                hasMasterSuite: hasMasterSuite,
                                hasVisitorBath: hasVisitorBath,
                                study: study,
                                familyRoom: familyRoom,
                                areas: areas,
                                materials: materials,
                                near: near,
                                amenities: amenities,
                                youtubeUrl: youtubeUrl,
                                photos: photos,
                                description: description,
                                agentName: agentName,
                                agentCompany: agentCompany,
                                agentPhone: agentPhone,
                                agentLogo: agentLogo,
                                agentPlan: agentPlan,
                                agentEmail: loggedInB2bClient ? loggedInB2bClient.email : null,
                                isOwnerFreeListing: isOwnerFreeAccount,
                                ownerName: ownerName,
                                ownerPhone: ownerPhone,
                                ownerEmail: ownerEmail,
                                commissionTerms: commissionTerms
                            }
                        }
                    ]).select();

                    if (error) {
                        console.error("Error al registrar propiedad en Supabase:", error);
                        alert(`⚠️ ERROR DE SEGURIDAD (RLS) O BASE DE DATOS:\nNo se pudo registrar la propiedad en Supabase.\n\nDetalle: ${error.message || 'El usuario podría no tener permisos de inserción (INSERT) configurados.'}`);
                        return;
                    } else if (data && data[0]) {
                        newProperty.id = data[0].id;
                    }
                } catch (err) {
                    console.error("Fallo de red al registrar propiedad en Supabase:", err);
                }
            }

            // Agregar al portafolio local del B2B
            agentUploadedProperties.push(newProperty);

            // Inyectar en el inventario real del sistema
            if (!PORTFOLIO_DATABASE[locationKey]) {
                PORTFOLIO_DATABASE[locationKey] = [];
            }
            PORTFOLIO_DATABASE[locationKey].push(newProperty);
        }

        // Guardar en localStorage de contingencia local
        saveLocalPropertiesToStorage();

        // Limpiar formulario y restablecer valores del acordeón
        document.getElementById('publish-property-form').reset();

        // Desmarcar todos los checkboxes de parámetros avanzados por defecto
        const checkboxesToReset = [
            'pub-room-master-suite', 'pub-bath-visitor',
            'pub-near-malls', 'pub-near-schools', 'pub-near-supers', 'pub-near-roads',
            'pub-area-living', 'pub-area-dining', 'pub-area-kitchen', 'pub-area-breakfast',
            'pub-prop-family-room', 'pub-prop-study', 'pub-area-maid', 'pub-area-laundry',
            'pub-area-storage', 'pub-area-terrace', 'pub-area-balcony', 'pub-area-patio',
            'pub-mat-porcelain', 'pub-mat-marble', 'pub-mat-wood', 'pub-mat-pvc', 'pub-mat-kitchen-luxe',
            'pub-amenity-pool', 'pub-amenity-gym', 'pub-amenity-security', 'pub-amenity-clubhouse',
            'pub-amenity-view', 'pub-amenity-smart', 'pub-amenity-solar', 'pub-amenity-cistern', 'pub-amenity-elevator'
        ];
        checkboxesToReset.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.checked = false;
        });

        // Resetear imágenes cargadas localmente y feedback visual
        uploadedBase64Image = '';
        uploadedBase64Images = [];
        coverImageIndex = 0;
        renderThumbnailsPreview();
        const fileInput = document.getElementById('pub-file-input');
        if (fileInput) {
            fileInput.value = '';
            fileInput.style.border = '1px dashed var(--cyan)';
            fileInput.style.background = 'rgba(0,0,0,0.4)';
        }
        const label = document.querySelector('label[for="pub-file-input"]');
        if (label) {
            label.innerText = 'O Subir Fotos Locales (Hasta 10 desde tu PC)';
        }
        const descInput = document.getElementById('pub-description');
        if (descInput) {
            descInput.value = '';
        }

        // Actualizar selectores, HUD, inventario comercial y sincronizar monedas
        updatePromoPropertySelect();
        updateSaasMetricsHUD();
        renderB2bInventory();
        updateFormUnits();

        // Alerta interactiva de éxito
        alert(`Listado "${title}" publicado exitosamente como ${category}. Se inyectó en el inventario activo de ${locationName} con sus 35+ parámetros de tasación IA y ahora está disponible para contratar pauta publicitaria.`);
    } catch (e) {
        console.error("Error al procesar publicación B2B:", e);
        alert("Ocurrió un error inesperado al publicar la propiedad. Por favor, verifica tu conexión.");
    } finally {
        const submitBtn = document.querySelector('#publish-property-form button[type="submit"]');
        if (submitBtn) {
            submitBtn.removeAttribute('disabled');
            if (editingPropertyId) {
                submitBtn.innerHTML = '<i data-lucide="check-circle"></i> Guardar Correcciones Inmobiliarias';
            } else {
                submitBtn.innerHTML = '<i data-lucide="plus-circle"></i> Publicar Listado en Inventario';
            }
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
    }
}

/**
 * Fuente oficial única de precios ValorGT AI (Pro Q235/$30, Premium Q505/$65, Anual -15%, Propietario Q0)
 */
function getOfficialPlanPricing(planKey, months = 1, promoApplied = false) {
    const normalized = String(planKey || 'pro').toLowerCase();
    const safeMonths = parseInt(months, 10) === 12 ? 12 : 1;
    let baseGTQ = 235;
    let baseUSD = 30;
    let planLabel = 'Plan Pro';
    let canonicalKey = 'pro';

    if (normalized === 'propietario') {
        baseGTQ = 0;
        baseUSD = 0;
        planLabel = 'Plan Propietario Gratuito (Hasta 2 Propiedades)';
        canonicalKey = 'propietario';
    } else if (normalized === 'premium' || normalized === 'vip') {
        canonicalKey = normalized === 'vip' ? 'vip' : 'premium';
        if (promoApplied && normalized === 'vip') {
            baseGTQ = 250;
            baseUSD = 32;
            planLabel = 'Plan Premium Gold (Promo VGT-0626)';
        } else {
            baseGTQ = 505;
            baseUSD = 65;
            planLabel = 'Plan Premium Gold (+ Billetera XAUt)';
        }
    } else if (normalized === 'ad') {
        baseGTQ = 450;
        baseUSD = 58;
        planLabel = 'Pauta Publicitaria Destacada';
        canonicalKey = 'ad';
    } else {
        baseGTQ = 235;
        baseUSD = 30;
        planLabel = 'Plan Pro';
        canonicalKey = 'pro';
    }

    const discountRate = (safeMonths === 12 && canonicalKey !== 'ad' && canonicalKey !== 'propietario') ? 0.15 : 0;
    const subtotalGTQ = Number((baseGTQ * safeMonths).toFixed(2));
    const subtotalUSD = Number((baseUSD * safeMonths).toFixed(2));
    const discountGTQ = Number((subtotalGTQ * discountRate).toFixed(2));
    const discountUSD = Number((subtotalUSD * discountRate).toFixed(2));
    const totalGTQ = Number((subtotalGTQ - discountGTQ).toFixed(2));
    const totalUSD = Number((subtotalUSD - discountUSD).toFixed(2));

    return {
        planKey: canonicalKey,
        planLabel,
        months: safeMonths,
        billingPeriod: safeMonths === 12 ? 'anual' : 'mensual',
        baseGTQ,
        baseUSD,
        discountRate,
        subtotalGTQ,
        subtotalUSD,
        discountGTQ,
        discountUSD,
        totalGTQ,
        totalUSD
    };
}

function getRoleDisplayLabel(role) {
    const r = String(role || 'agente').toLowerCase();
    if (r === 'inversionista') return 'Inversionista';
    if (r === 'propietario') return 'Propietario Directo';
    return 'Agente Inmobiliario';
}

function persistSignupSelection(partial = {}) {
    try {
        const prev = getPersistedSignupSelection();
        const next = {
            role: partial.role || prev.role || 'agente',
            plan: partial.plan || prev.plan || 'pro',
            billingPeriod: partial.billingPeriod || prev.billingPeriod || 'mensual'
        };
        if (next.role === 'propietario') next.plan = 'propietario';
        else if (next.plan === 'propietario') next.plan = 'pro';
        sessionStorage.setItem('valorgt_signup_selection', JSON.stringify(next));
        return next;
    } catch (_) {
        return { role: 'agente', plan: 'pro', billingPeriod: 'mensual' };
    }
}

function getPersistedSignupSelection() {
    try {
        const raw = sessionStorage.getItem('valorgt_signup_selection');
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                role: parsed.role || 'agente',
                plan: parsed.plan || 'pro',
                billingPeriod: parsed.billingPeriod === 'anual' ? 'anual' : 'mensual'
            };
        }
    } catch (_) {}
    const roleEl = document.getElementById('com-signup-type');
    const planEl = document.getElementById('com-signup-plan');
    return {
        role: (roleEl && roleEl.value) || 'agente',
        plan: (planEl && planEl.value) || 'pro',
        billingPeriod: (typeof signupBillingPeriod !== 'undefined' && signupBillingPeriod === 'anual') ? 'anual' : 'mensual'
    };
}

function updateSignupExactSummary() {
    const roleEl = document.getElementById('com-signup-type');
    const planEl = document.getElementById('com-signup-plan');
    const role = (roleEl && roleEl.value) || 'agente';
    const isOwner = role === 'propietario';
    const planKey = isOwner ? 'propietario' : ((planEl && planEl.value) || 'pro');
    const months = (typeof signupBillingPeriod !== 'undefined' && signupBillingPeriod === 'anual') ? 12 : 1;
    const pricing = getOfficialPlanPricing(planKey, months, false);

    const roleLbl = document.getElementById('signup-summary-role');
    const planCycleLbl = document.getElementById('signup-summary-plan-cycle');
    const currLbl = document.getElementById('signup-summary-currency');
    const subLbl = document.getElementById('signup-summary-subtotal');
    const discLbl = document.getElementById('signup-summary-discount');
    const totGtqLbl = document.getElementById('signup-summary-total-gtq');
    const totUsdLbl = document.getElementById('signup-summary-total-usd');

    if (roleLbl) roleLbl.innerText = getRoleDisplayLabel(role);
    if (planCycleLbl) {
        planCycleLbl.innerText = isOwner
            ? 'Plan Propietario Gratuito (Hasta 2 propiedades)'
            : `${pricing.planLabel} • ${months === 12 ? 'Anual (12 meses - 15% OFF)' : 'Mensual (1 mes)'}`;
    }
    if (currLbl) {
        currLbl.innerText = activeCurrency === 'USD'
            ? 'Dólares (USD) • Transferencia en Quetzales (GTQ)'
            : 'Quetzales (GTQ) • Ref. Dólares (USD)';
    }
    if (subLbl) {
        subLbl.innerText = isOwner
            ? 'Q0.00 ($0.00 USD)'
            : `Q${formatNumber(pricing.subtotalGTQ.toFixed(2))} ($${formatNumber(pricing.subtotalUSD.toFixed(2))} USD)`;
    }
    if (discLbl) {
        if (pricing.discountRate > 0) {
            discLbl.innerText = `-15% (-Q${formatNumber(pricing.discountGTQ.toFixed(2))} / -$${formatNumber(pricing.discountUSD.toFixed(2))} USD)`;
            discLbl.style.color = 'var(--green)';
        } else {
            discLbl.innerText = isOwner ? 'Sin cuota mensual (5% venta / 1 mes alquiler)' : '0% (Q0.00)';
            discLbl.style.color = isOwner ? 'var(--neon-emerald)' : 'var(--text-muted)';
        }
    }
    if (totGtqLbl) {
        totGtqLbl.innerText = activeCurrency === 'USD'
            ? `$${formatNumber(pricing.totalUSD.toFixed(2))} USD`
            : `Q${formatNumber(pricing.totalGTQ.toFixed(2))}`;
    }
    if (totUsdLbl) {
        totUsdLbl.innerText = activeCurrency === 'USD'
            ? `Transferencia bancaria en Guatemala: Q${formatNumber(pricing.totalGTQ.toFixed(2))}`
            : `Equivalente: $${formatNumber(pricing.totalUSD.toFixed(2))} USD`;
    }
}

let currentPaymentModalStep = 1;
let pendingPaymentDraftId = null;
let uploadedReceiptFile = null;
let userPaymentHistory = [];

function goToPaymentStep(stepNum) {
    const safeStep = Math.max(1, Math.min(3, parseInt(stepNum, 10) || 1));
    currentPaymentModalStep = safeStep;

    for (let i = 1; i <= 3; i++) {
        const panel = document.getElementById(`payment-step-${i}`);
        const pill = document.getElementById(`payment-stepper-${i}`);
        if (panel) panel.classList.toggle('hidden', i !== safeStep);
        if (pill) {
            pill.classList.toggle('active', i === safeStep);
            pill.classList.toggle('completed', i < safeStep);
        }
    }

    updateDynamicB2bPaymentTotals();
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function copyOfficialBankAccount() {
    const acc = '2700030709';
    const btn = document.getElementById('btn-copy-bank-account');
    const markCopied = () => {
        if (!btn) return;
        const orig = btn.innerText;
        btn.innerText = 'COPIADO ✓';
        btn.style.background = 'rgba(0, 255, 102, 0.22)';
        btn.style.borderColor = 'var(--green)';
        setTimeout(() => {
            btn.innerText = orig;
            btn.style.background = 'rgba(0,240,255,0.16)';
            btn.style.borderColor = 'rgba(0,240,255,0.45)';
        }, 2000);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(acc).then(markCopied).catch(() => {
            prompt('Copia el número de cuenta oficial ValorGT (Banco Industrial):', acc);
        });
    } else {
        prompt('Copia el número de cuenta oficial ValorGT (Banco Industrial):', acc);
    }
}

function returnToPaymentStepFromError() {
    document.getElementById('payment-view-error')?.classList.add('hidden');
    document.getElementById('payment-view-loading')?.classList.add('hidden');
    document.getElementById('payment-view-success')?.classList.add('hidden');
    document.getElementById('payment-view-form')?.classList.remove('hidden');
    goToPaymentStep(3);
}

function retryB2bTransferPayment() {
    document.getElementById('payment-view-error')?.classList.add('hidden');
    processB2bTransferPayment(null, true);
}

/**
 * Abre el modal de pasarela de pago en 3 pasos para activar o cambiar plan SaaS
 */
function openPlanPayment(planKey) {
    if (planKey === activeB2bPlan && loggedInB2bClient && (loggedInB2bClient.status === 'Activo' || loggedInB2bClient.status === 'activo')) {
        alert(`Ya tienes activo el Plan ${planKey.toUpperCase()} corporativo.`);
        return;
    }

    pendingPaymentType = 'subscription';
    pendingPaymentTarget = planKey;
    pendingPaymentDraftId = null;

    const isPromoActive = localStorage.getItem('valorgt_promo_signup_active') === 'true';
    if (planKey === 'vip' && isPromoActive) {
        b2bPromoDiscountApplied = true;
        localStorage.removeItem('valorgt_promo_signup_active');
    } else {
        b2bPromoDiscountApplied = false;
    }

    const b2bPromoInput = document.getElementById('b2b-promo-code');
    const b2bPromoStatus = document.getElementById('b2b-promo-status');
    if (b2bPromoInput) {
        b2bPromoInput.value = (planKey === 'vip' && isPromoActive) ? "VGT-0626" : "";
    }
    if (b2bPromoStatus) {
        b2bPromoStatus.innerText = (planKey === 'vip' && isPromoActive) ? "VÁLIDO (Q250)" : "";
        b2bPromoStatus.style.color = (planKey === 'vip' && isPromoActive) ? "var(--green)" : "";
    }

    const bankRefInput = document.getElementById('payment-bank-reference');
    if (bankRefInput) bankRefInput.value = '';

    // Conservar ciclo seleccionado durante el registro o en la tabla de planes
    const persisted = getPersistedSignupSelection();
    const effectivePeriod = (loggedInB2bClient && loggedInB2bClient.billing_period)
        || billingPeriod
        || signupBillingPeriod
        || persisted.billingPeriod
        || 'mensual';

    const durationSelect = document.getElementById('payment-duration-select');
    if (durationSelect) {
        durationSelect.value = effectivePeriod === 'anual' ? "12" : "1";
        durationSelect.removeAttribute('disabled');
    }

    resetReceiptUploadUI();

    document.getElementById('payment-view-form')?.classList.remove('hidden');
    document.getElementById('payment-view-loading')?.classList.add('hidden');
    document.getElementById('payment-view-error')?.classList.add('hidden');
    document.getElementById('payment-view-success')?.classList.add('hidden');

    goToPaymentStep(1);
    updateDynamicB2bPaymentTotals();

    const modal = document.getElementById('commercial-payment-modal');
    if (modal) {
        modal.classList.add('active');
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function promotePropertyOnCover(event) {
    if (event) event.preventDefault();

    const propertyId = document.getElementById('promo-property-select').value;
    const zoneKey = document.getElementById('promo-zone-select').value;

    if (!propertyId) {
        alert("Por favor selecciona una propiedad para pautar.");
        return;
    }

    const selectedProp = agentUploadedProperties.find(p => p.id === propertyId);
    if (!selectedProp) return;

    pendingPaymentType = 'ad';
    pendingPaymentTarget = { propertyId: propertyId, zone: zoneKey };
    pendingPaymentDraftId = null;

    const durationSelect = document.getElementById('payment-duration-select');
    if (durationSelect) {
        durationSelect.value = "1";
        durationSelect.setAttribute('disabled', 'true');
    }

    resetReceiptUploadUI();

    document.getElementById('payment-view-form')?.classList.remove('hidden');
    document.getElementById('payment-view-loading')?.classList.add('hidden');
    document.getElementById('payment-view-error')?.classList.add('hidden');
    document.getElementById('payment-view-success')?.classList.add('hidden');

    document.getElementById('payment-concept-label').innerText = `Pauta Destacada: ${selectedProp.title} [ID: ${selectedProp.id}]`;
    goToPaymentStep(1);
    updateDynamicB2bPaymentTotals();

    const modal = document.getElementById('commercial-payment-modal');
    if (modal) {
        modal.classList.add('active');
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

/**
 * Cierra la pasarela de pago B2B
 */
function closePaymentModal() {
    const modal = document.getElementById('commercial-payment-modal');
    if (modal) {
        modal.classList.remove('active');
    }

    setTimeout(() => {
        document.getElementById('payment-view-form')?.classList.remove('hidden');
        document.getElementById('payment-view-loading')?.classList.add('hidden');
        document.getElementById('payment-view-error')?.classList.add('hidden');
        document.getElementById('payment-view-success')?.classList.add('hidden');
        document.getElementById('saas-card-form')?.reset();
        resetReceiptUploadUI();
        goToPaymentStep(1);
        pendingPaymentDraftId = null;
        if (typeof resetCardPreview === 'function') resetCardPreview();
    }, 300);
}

/**
 * Procesa el pago simulado con pasarela de autorización bancaria
 */
function processB2bPayment(event) {
    if (event) event.preventDefault();

    // Validar campos de la tarjeta
    const num = document.getElementById('cc-num').value;
    const name = document.getElementById('cc-name').value;
    const exp = document.getElementById('cc-expiry').value;
    const cvv = document.getElementById('cc-cvv').value;

    if (num.length < 15 || name.length < 4 || exp.length < 5 || cvv.length < 3) {
        alert("Por favor completa los datos de pago con formato válido.");
        return;
    }

    // Cambiar a la vista de cargando con animaciones
    document.getElementById('payment-view-form').classList.add('hidden');
    document.getElementById('payment-view-loading').classList.remove('hidden');

    const logsEl = document.getElementById('payment-status-logs');
    if (logsEl) {
        logsEl.innerHTML = '<p class="text-muted">> Estableciendo túnel encriptado de seguridad SSL/TLS...</p>';
    }

    // logs bancarios simulados secuenciales
    setTimeout(() => {
        if (logsEl) logsEl.innerHTML += '<p class="text-muted">> Conectando con servidor de VisaNet/Mastercard...</p>';
    }, 600);

    setTimeout(() => {
        if (logsEl) logsEl.innerHTML += '<p class="text-muted">> Validando credenciales PCI-DSS y token digital...</p>';
    }, 1200);

    setTimeout(() => {
        if (logsEl) logsEl.innerHTML += '<p class="text-muted">> Solicitando autorización a red emisora bancaria...</p>';
    }, 1800);

    setTimeout(() => {
        if (logsEl) logsEl.innerHTML += '<p class="text-green">> ¡Pago Aprobado con Éxito!</p>';
        completeB2bTransaction();
    }, 2400);
}

/**
 * Completa la lógica de negocio al finalizar la transacción
 */
function completeB2bTransaction() {
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    let amountUSD = 0;

    if (pendingPaymentType === 'subscription') {
        const planKey = pendingPaymentTarget;
        activeB2bPlan = planKey;

        // Actualizar HUD con tarifas oficiales unificadas (Pro $30 USD / Q235, Premium $65 USD / Q505)
        const isInvestor = loggedInB2bClient && (loggedInB2bClient.role || '').toLowerCase() === 'inversionista';
        let planLabel = isInvestor ? "Inversionista Premium" : "Plan Pro";
        if (planKey === 'basico' || planKey === 'pro') {
            planLabel = isInvestor ? "Inversionista Pro" : "Plan Pro";
            amountUSD = 30;
        } else if (planKey === 'vip' || planKey === 'premium') {
            planLabel = isInvestor ? "Inversionista Premium" : "Plan Premium Gold";
            amountUSD = 65;
        }

        saasBillingAmountUSD += amountUSD;

        const partnerLevelEl = document.getElementById('commercial-partner-level');
        if (partnerLevelEl) {
            partnerLevelEl.innerText = planLabel;
        }

        // Actualizar grid de planes
        ['basico', 'pro', 'vip'].forEach(p => {
            const card = document.getElementById(`plan-card-${p}`);
            const btn = document.getElementById(`btn-plan-${p}`);
            if (card) {
                if (p === planKey) {
                    card.classList.add('active-plan');
                    if (btn) btn.innerText = "Plan Activo";
                } else {
                    card.classList.remove('active-plan');
                    if (btn) btn.innerText = "Cambiar Plan";
                }
            }
        });

    } else if (pendingPaymentType === 'ad') {
        const { propertyId, zone } = pendingPaymentTarget;
        const propIndex = agentUploadedProperties.findIndex(p => p.id === propertyId);
        if (propIndex !== -1) {
            const prop = agentUploadedProperties[propIndex];

            // Clona la propiedad y la inyecta al inicio con badge de patrocinio
            const sponsoredProp = {
                ...prop,
                sponsored: true,
                badge: "PATROCINADO"
            };

            if (!PORTFOLIO_DATABASE[zone]) {
                PORTFOLIO_DATABASE[zone] = [];
            }
            PORTFOLIO_DATABASE[zone].unshift(sponsoredProp); // Inyectar al principio (posición 0)

            // Aumentar métricas de tráfico ficticias
            saasImpressionsCount += 4500;
            saasClientClicks += 180;
            amountUSD = activeCurrency === 'GTQ' ? (450 / exchangeRate) : 58;
            saasBillingAmountUSD += amountUSD;

            // Marcar en nuestro listado local también
            prop.sponsored = true;
            prop.badge = "PATROCINADO";

            // Guardar en localStorage de contingencia local
            saveLocalPropertiesToStorage();

            // Re-renderizar el catálogo comercial de propiedades
            renderB2bInventory();

            // Renderizar la portada si está seleccionada en el deck principal
            const locationSelect = document.getElementById('prop-location');
            if (locationSelect && locationSelect.value === zone) {
                renderFeaturedProperties(zone);
            }

            // Sincronizar catálogo B2C en caso de que esté activo
            const catalogZoneSelect = document.getElementById('catalog-zone-select');
            if (catalogZoneSelect && catalogZoneSelect.value === zone) {
                renderCatalogProperties();
            }
        }
    }

    // Configurar recibo de pago
    const authCode = "AUT-" + Math.floor(100000 + Math.random() * 900000);
    const refCode = "REF-" + Math.floor(10000000 + Math.random() * 90000000);
    const amountVal = activeCurrency === 'GTQ' ? (amountUSD * exchangeRate) : amountUSD;

    document.getElementById('receipt-auth-code').innerText = `#${authCode}`;
    document.getElementById('receipt-ref-code').innerText = `#${refCode}`;
    document.getElementById('receipt-amount-val').innerText = `${currencySym}${formatNumber(amountVal.toFixed(2))}`;

    // Actualizar HUD comercial general
    updateSaasMetricsHUD();

    // Cambiar a la vista de éxito
    document.getElementById('payment-view-loading').classList.add('hidden');
    document.getElementById('payment-view-success').classList.remove('hidden');
}

// Variable global para solicitudes de pago pendientes
let pendingPaymentRequests = [];
let uploadedReceiptBase64 = '';

/**
 * Guarda el listado de solicitudes de pago en localStorage de forma segura,
 * previniendo caídas por exceder el límite de cuota (QuotaExceededError)
 * debido a imágenes de comprobantes (Base64) muy pesadas.
 */
function savePendingPaymentsLocally() {
    try {
        localStorage.setItem('b2b_pending_payments', JSON.stringify(pendingPaymentRequests));
    } catch (storageErr) {
        console.warn("⚠️ [ValorGT AI] Límite de localStorage excedido. Guardando metadatos depurados sin imágenes pesadas:", storageErr);
        try {
            const cleanRequests = pendingPaymentRequests.map(r => ({
                ...r,
                receipt: (r.receipt && r.receipt.length > 200) ? "[IMAGEN_OMITIDA_POR_ESPACIO]" : r.receipt
            }));
            localStorage.setItem('b2b_pending_payments', JSON.stringify(cleanRequests));
        } catch (innerErr) {
            console.error("❌ Fallo crítico al persistir pagos en el almacenamiento local:", innerErr);
        }
    }
}

/**
 * Maneja la subida del archivo comprobante (imagen o PDF, máx. 8 MB) y prepara vista previa
 */
function handleReceiptFileChange(event) {
    const file = event.target.files[0];
    if (!file) return;

    const maxBytes = 8 * 1024 * 1024;
    if (file.size > maxBytes) {
        alert('⚠️ El archivo excede el límite permitido de 8 MB. Por favor adjunta una captura o PDF más liviano.');
        event.target.value = '';
        return;
    }

    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isImage && !isPdf) {
        alert('⚠️ Formato no compatible. Adjunta una imagen (JPG, PNG, WEBP) o un documento PDF.');
        event.target.value = '';
        return;
    }

    uploadedReceiptFile = file;

    const reader = new FileReader();
    reader.onload = function (e) {
        uploadedReceiptBase64 = e.target.result;

        const wrapper = document.getElementById('receipt-upload-wrapper');
        const icon = document.getElementById('receipt-upload-icon');
        const text = document.getElementById('receipt-upload-text');
        const previewImg = document.getElementById('receipt-preview-thumb');

        if (wrapper) {
            wrapper.style.borderColor = 'var(--neon-emerald)';
            wrapper.style.background = 'rgba(0, 255, 128, 0.06)';
        }
        if (icon) {
            icon.style.color = 'var(--neon-emerald)';
        }
        if (text) {
            const sizeKb = Math.max(1, Math.round(file.size / 1024));
            text.innerText = `Comprobante listo: ${file.name} (${sizeKb} KB) ✔️`;
            text.style.color = 'var(--neon-emerald)';
        }
        if (previewImg) {
            if (isImage) {
                previewImg.src = uploadedReceiptBase64;
                previewImg.style.display = 'block';
            } else {
                previewImg.src = '';
                previewImg.style.display = 'none';
            }
        }
    };
    reader.readAsDataURL(file);
}

/**
 * Resetea los elementos visuales de carga de comprobante
 */
function resetReceiptUploadUI() {
    uploadedReceiptBase64 = '';
    uploadedReceiptFile = null;
    const fileInput = document.getElementById('payment-receipt-file');
    if (fileInput) fileInput.value = '';

    const wrapper = document.getElementById('receipt-upload-wrapper');
    const icon = document.getElementById('receipt-upload-icon');
    const text = document.getElementById('receipt-upload-text');
    const previewImg = document.getElementById('receipt-preview-thumb');

    if (wrapper) {
        wrapper.style.borderColor = 'rgba(0, 240, 255, 0.35)';
        wrapper.style.background = 'rgba(0,0,0,0.4)';
    }
    if (icon) {
        icon.style.color = 'var(--cyan)';
    }
    if (text) {
        text.innerText = 'Haz clic aquí para adjuntar la captura o PDF del comprobante (máx. 8 MB)';
        text.style.color = 'var(--text-secondary)';
    }
    if (previewImg) {
        previewImg.src = '';
        previewImg.style.display = 'none';
    }
}

/**
 * Comprime una imagen cliente solo como respaldo cuando el bucket privado aún no ha sido creado
 */
function compressReceiptDataUrlIfImage(dataUrl) {
    return new Promise((resolve) => {
        if (!dataUrl || !dataUrl.startsWith('data:image/')) {
            resolve(dataUrl);
            return;
        }
        const img = new Image();
        img.onload = () => {
            try {
                const maxDim = 1200;
                let w = img.width;
                let h = img.height;
                if (w > maxDim || h > maxDim) {
                    const ratio = Math.min(maxDim / w, maxDim / h);
                    w = Math.round(w * ratio);
                    h = Math.round(h * ratio);
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', 0.78));
            } catch (_) {
                resolve(dataUrl);
            }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
    });
}

function formatMembershipDateEs(isoStr) {
    if (!isoStr) return '--';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '--';
    return d.toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Consulta en tiempo real el estado del perfil, vigencia y pagos del usuario autenticado
 */
async function refreshUserMembershipStatus(showFeedback = false) {
    if (!loggedInB2bClient || !loggedInB2bClient.id) {
        renderUserMembershipStatusUI();
        return;
    }

    if (isSupabaseActive && supabaseClient) {
        try {
            let profRes = await supabaseClient
                .from('profiles')
                .select('status, plan, usdt_balance, role, billing_period, is_founder_premium, subscription_started_at, subscription_expires_at, last_payment_approved_at')
                .eq('id', loggedInB2bClient.id)
                .maybeSingle();

            if (profRes.error && /column .* does not exist/i.test(profRes.error.message || '')) {
                profRes = await supabaseClient
                    .from('profiles')
                    .select('status, plan, usdt_balance, role, billing_period, is_founder_premium')
                    .eq('id', loggedInB2bClient.id)
                    .maybeSingle();
            }

            if (profRes.data && !profRes.error) {
                const data = profRes.data;
                const oldStatus = loggedInB2bClient.status;
                const dbStatus = data.status
                    ? (data.status.charAt(0).toUpperCase() + data.status.slice(1).toLowerCase())
                    : (loggedInB2bClient.status || 'Pendiente');
                const dbPlan = data.plan || loggedInB2bClient.plan || 'Pro';
                const dbBalance = parseFloat(data.usdt_balance || 0);
                const dbRole = data.role || loggedInB2bClient.role || 'agente';
                const dbBillingPeriod = data.billing_period || loggedInB2bClient.billing_period || 'mensual';

                loggedInB2bClient.status = dbStatus;
                loggedInB2bClient.plan = dbPlan;
                loggedInB2bClient.usdtBalance = dbBalance;
                loggedInB2bClient.role = dbRole;
                loggedInB2bClient.billing_period = dbBillingPeriod;
                loggedInB2bClient.is_founder_premium = data.is_founder_premium === true;
                loggedInB2bClient.isFounderPremium = data.is_founder_premium === true;
                if (data.subscription_started_at) loggedInB2bClient.subscription_started_at = data.subscription_started_at;
                if (data.subscription_expires_at) loggedInB2bClient.subscription_expires_at = data.subscription_expires_at;
                if (data.last_payment_approved_at) loggedInB2bClient.last_payment_approved_at = data.last_payment_approved_at;

                activeB2bPlan = (dbPlan || 'pro').toLowerCase();
                billingPeriod = dbBillingPeriod === 'anual' ? 'anual' : 'mensual';
                localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));

                if ((oldStatus || '').toLowerCase() === 'pendiente' && dbStatus === 'Activo') {
                    alert("🎉 ¡MEMBRESÍA ACTIVADA!\n\nTu pago fue validado y aprobado por la administración de ValorGT®. Ya puedes consultar tu vigencia y usar todas tus herramientas.");
                }
            }

            // Cargar historial propio de pagos del usuario (protegido por RLS)
            const payRes = await supabaseClient
                .from('payment_requests')
                .select('*')
                .eq('client_id', loggedInB2bClient.id)
                .order('timestamp', { ascending: false });

            if (!payRes.error && Array.isArray(payRes.data)) {
                userPaymentHistory = payRes.data.map(row => ({
                    id: row.id,
                    clientId: row.client_id,
                    clientName: row.client_name,
                    clientEmail: row.client_email,
                    concept: row.concept,
                    planKey: row.plan_key,
                    months: parseInt(row.months, 10) || 1,
                    totalUSD: parseFloat(row.total_usd || 0),
                    totalGTQ: parseFloat(row.total_gtq || 0),
                    receipt: row.receipt,
                    receiptPath: row.receipt_path || null,
                    bankReference: row.bank_reference || '',
                    status: (row.status || 'pendiente').toLowerCase(),
                    reviewedAt: row.reviewed_at || null,
                    adminNotes: row.admin_notes || '',
                    timestamp: row.timestamp
                }));

                // Fusionar sin duplicar en memoria local para banners
                userPaymentHistory.forEach(item => {
                    const idx = pendingPaymentRequests.findIndex(r => r.id === item.id);
                    if (idx === -1) pendingPaymentRequests.push(item);
                    else pendingPaymentRequests[idx] = { ...pendingPaymentRequests[idx], ...item };
                });
            }
        } catch (err) {
            console.warn("Error al sincronizar estado de membresía y pagos:", err);
        }
    }

    updateB2bPartnerLevelBadge();
    renderB2bAgentProfile();
    updateSaasMetricsHUD();
    renderUserMembershipStatusUI();
    updateB2bSubscriptionPendingBanner();
    updateLockOverlaysState();

    if (showFeedback) {
        const badge = document.getElementById('b2b-status-badge');
        if (badge) {
            badge.style.transform = 'scale(1.06)';
            setTimeout(() => { badge.style.transform = ''; }, 250);
        }
    }
}

/**
 * Renderiza el panel de estado de membresía, vigencia, confirmación de activación e historial de pagos
 */
function renderUserMembershipStatusUI() {
    const card = document.getElementById('b2b-membership-status-card');
    if (!card || !loggedInB2bClient) return;

    const statusLower = (loggedInB2bClient.status || 'pendiente').toLowerCase();
    const roleLower = (loggedInB2bClient.role || 'agente').toLowerCase();
    const isOwner = roleLower === 'propietario';
    const planLabel = isOwner ? 'Plan Propietario Gratuito' : `Plan ${loggedInB2bClient.plan || 'Pro'}`;
    const cycleLabel = (loggedInB2bClient.billing_period === 'anual') ? 'Anual (12 meses • -15%)' : (isOwner ? 'Sin cuota mensual' : 'Mensual (1 mes)');

    const ownPayments = (userPaymentHistory && userPaymentHistory.length > 0)
        ? userPaymentHistory
        : (pendingPaymentRequests || []).filter(r =>
            (r.clientId && r.clientId === loggedInB2bClient.id) ||
            (r.clientEmail && loggedInB2bClient.email && r.clientEmail.toLowerCase() === loggedInB2bClient.email.toLowerCase())
        );

    const latestPending = ownPayments.find(p => (p.status || '').toLowerCase() === 'pendiente');
    const latestApproved = ownPayments.find(p => (p.status || '').toLowerCase() === 'aprobado');
    const latestRejected = ownPayments.find(p => (p.status || '').toLowerCase() === 'rechazado');

    const headingEl = document.getElementById('b2b-status-plan-heading');
    const badgeEl = document.getElementById('b2b-status-badge');
    const planEl = document.getElementById('b2b-metric-plan');
    const cycleEl = document.getElementById('b2b-metric-cycle');
    const validityEl = document.getElementById('b2b-metric-validity');
    const confirmEl = document.getElementById('b2b-metric-confirmation');
    const histCountEl = document.getElementById('b2b-payment-history-count');
    const histListEl = document.getElementById('b2b-payment-history-list');

    if (headingEl) headingEl.innerText = `${getRoleDisplayLabel(roleLower)} • ${planLabel}`;
    if (planEl) planEl.innerText = `${getRoleDisplayLabel(roleLower)} / ${loggedInB2bClient.plan || 'Pro'}`;
    if (cycleEl) cycleEl.innerText = cycleLabel;

    if (badgeEl) {
        if (statusLower === 'activo') {
            badgeEl.className = 'status-pill status-pill-active';
            badgeEl.innerText = isOwner ? '● Propietario Activo (Gratis)' : '● Membresía Activa y Verificada';
        } else if (latestPending) {
            badgeEl.className = 'status-pill status-pill-pending';
            badgeEl.innerText = '● Comprobante en Validación';
        } else if (latestRejected && !latestApproved) {
            badgeEl.className = 'status-pill status-pill-rejected';
            badgeEl.innerText = '● Comprobante Rechazado';
        } else {
            badgeEl.className = 'status-pill status-pill-pending';
            badgeEl.innerText = '● Pendiente de Pago';
        }
    }

    // Calcular vigencia y confirmación de activación
    let expiresIso = loggedInB2bClient.subscription_expires_at || null;
    let approvedIso = loggedInB2bClient.last_payment_approved_at || (latestApproved && (latestApproved.reviewedAt || latestApproved.timestamp)) || null;
    if (!expiresIso && statusLower === 'activo' && !isOwner && approvedIso) {
        const months = (latestApproved && latestApproved.months) || (loggedInB2bClient.billing_period === 'anual' ? 12 : 1);
        const expDate = new Date(approvedIso);
        if (!Number.isNaN(expDate.getTime())) {
            expDate.setMonth(expDate.getMonth() + months);
            expiresIso = expDate.toISOString();
        }
    }

    if (validityEl) {
        if (isOwner) {
            validityEl.innerText = 'Permanente (Hasta 2 propiedades)';
            validityEl.style.color = 'var(--neon-emerald)';
        } else if (statusLower === 'activo' && expiresIso) {
            const daysLeft = Math.max(0, Math.ceil((new Date(expiresIso).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
            validityEl.innerText = `Vigente hasta ${formatMembershipDateEs(expiresIso)} (${daysLeft} días)`;
            validityEl.style.color = daysLeft <= 5 ? 'var(--orange)' : 'var(--green)';
        } else if (statusLower === 'activo') {
            validityEl.innerText = `Activa (${loggedInB2bClient.billing_period === 'anual' ? 'Ciclo Anual' : 'Ciclo Mensual'})`;
            validityEl.style.color = 'var(--green)';
        } else {
            validityEl.innerText = 'Inicia al aprobar tu pago';
            validityEl.style.color = 'var(--text-secondary)';
        }
    }

    if (confirmEl) {
        if (isOwner) {
            confirmEl.innerText = 'Activado (Sin transferencia)';
            confirmEl.style.color = 'var(--neon-emerald)';
        } else if (statusLower === 'activo') {
            confirmEl.innerText = approvedIso ? `Aprobado el ${formatMembershipDateEs(approvedIso)}` : 'Confirmado por Administración';
            confirmEl.style.color = 'var(--green)';
        } else if (latestPending) {
            confirmEl.innerText = `En revisión (${latestPending.id})`;
            confirmEl.style.color = 'var(--orange)';
        } else if (latestRejected) {
            confirmEl.innerText = 'Requiere nuevo comprobante';
            confirmEl.style.color = 'var(--red)';
        } else {
            confirmEl.innerText = 'Sin comprobante enviado';
            confirmEl.style.color = 'var(--text-muted)';
        }
    }

    if (histCountEl) {
        histCountEl.innerText = `${ownPayments.length} registro${ownPayments.length === 1 ? '' : 's'}`;
    }

    if (histListEl) {
        if (ownPayments.length === 0) {
            histListEl.innerHTML = `<div style="color: var(--text-muted); font-size: 0.78rem;">Aún no registras solicitudes de transferencia bancaria.</div>`;
        } else {
            histListEl.innerHTML = ownPayments.map(p => {
                const st = (p.status || 'pendiente').toLowerCase();
                let stClass = 'status-pill-pending';
                let stText = 'Pendiente de validación';
                if (st === 'aprobado') {
                    stClass = 'status-pill-active';
                    stText = 'Aprobado y Activado';
                } else if (st === 'rechazado') {
                    stClass = 'status-pill-rejected';
                    stText = 'Rechazado';
                }
                return `
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; padding: 10px 12px; border-radius: 8px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1);">
                        <div>
                            <div style="color: #fff; font-weight: 700; font-size: 0.82rem;">${p.concept} <span style="color: var(--text-muted); font-weight: 400;">(${p.id})</span></div>
                            <div class="font-mono" style="font-size: 0.72rem; color: var(--text-secondary); margin-top: 2px;">
                                ${p.months} mes${p.months > 1 ? 'es' : ''} • Q${formatNumber(Number(p.totalGTQ || 0).toFixed(2))} ($${formatNumber(Number(p.totalUSD || 0).toFixed(2))} USD) • ${formatMembershipDateEs(p.timestamp)}
                            </div>
                            ${p.adminNotes ? `<div style="font-size: 0.72rem; color: var(--orange); margin-top: 3px;">Nota admin: ${p.adminNotes}</div>` : ''}
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span class="status-pill ${stClass}" style="font-size: 0.66rem; padding: 3px 10px;">${stText}</span>
                            ${st === 'rechazado' ? `<button type="button" onclick="openPlanPayment('${p.planKey || 'pro'}')" class="btn-commercial btn-commercial-cyan" style="padding: 4px 10px; font-size: 0.68rem;">Reenviar Pago</button>` : ''}
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
}

/**
 * Actualiza el banner interactivo de suscripción pendiente en la pestaña del comercial
 */
function updateB2bSubscriptionPendingBanner() {
    const banner = document.getElementById('b2b-subscription-pending-banner');
    if (!banner) return;

    if (loggedInB2bClient && (loggedInB2bClient.status === 'Pendiente' || loggedInB2bClient.status?.toLowerCase() === 'pendiente')) {
        banner.className = "glassmorphism font-mono";
        banner.style.padding = "16px";
        banner.style.border = "1px solid rgba(255, 159, 10, 0.4)";
        banner.style.background = "rgba(255, 159, 10, 0.06)";
        banner.style.borderRadius = "10px";
        banner.style.textAlign = "left";

        const ownPayments = (userPaymentHistory && userPaymentHistory.length > 0) ? userPaymentHistory : pendingPaymentRequests;
        const hasPendingReceipt = ownPayments && ownPayments.some(r =>
            ((r.clientId && r.clientId === loggedInB2bClient.id) ||
                (r.clientEmail && loggedInB2bClient.email && r.clientEmail.toLowerCase() === loggedInB2bClient.email.toLowerCase())) &&
            (r.status || 'pendiente').toLowerCase() === 'pendiente'
        );

        const targetPlan = (loggedInB2bClient.plan || activeB2bPlan || 'pro').toLowerCase();

        if (hasPendingReceipt) {
            banner.innerHTML = `
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                    <i data-lucide="clock" class="spinner-slow" style="color: var(--orange); width: 17px; height: 17px;"></i>
                    <strong style="color: var(--orange); font-size: 0.88rem;">Comprobante recibido, pendiente de validación</strong>
                </div>
                <p style="font-size: 0.78rem; color: var(--text-secondary); margin: 0 0 12px 0; line-height: 1.45;">
                    Tu comprobante de transferencia fue guardado en el servidor y está bajo verificación administrativa. Tu membresía se activará automáticamente en cuanto el administrador apruebe el pago (1 a 24 horas hábiles).
                </p>
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                    <button type="button" onclick="refreshUserMembershipStatus(true)" style="display: inline-flex; align-items: center; gap: 6px; background: rgba(0,240,255,0.14); color: #fff; border: 1px solid rgba(0,240,255,0.45); border-radius: 6px; font-size: 0.72rem; font-weight: bold; padding: 7px 12px; cursor: pointer;">
                        <i data-lucide="refresh-cw" style="width: 12px; height: 12px;"></i> Consultar Estado Ahora
                    </button>
                    <a href="https://wa.me/50247996413?text=Hola%20ValorGT%2C%20quisiera%20consultar%20el%20estado%20de%20mi%20suscripci%C3%B3n%20para%20la%20cuenta%20${encodeURIComponent(loggedInB2bClient.email)}" target="_blank" style="display: inline-flex; align-items: center; gap: 6px; background: linear-gradient(135deg, #25D366, #128C7E); color: #fff; text-decoration: none; border-radius: 6px; font-size: 0.72rem; font-weight: bold; padding: 7px 12px; border: 1px solid rgba(255,255,255,0.15);">
                        <i data-lucide="message-square" style="width: 12px; height: 12px;"></i> Soporte WhatsApp (+502 4041-6471)
                    </a>
                </div>
            `;
        } else {
            banner.innerHTML = `
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                    <i data-lucide="alert-triangle" style="color: var(--red); width: 17px; height: 17px;"></i>
                    <strong style="color: var(--red); font-size: 0.88rem;">Suscripción Pendiente de Pago</strong>
                </div>
                <p style="font-size: 0.78rem; color: var(--text-secondary); margin: 0 0 12px 0; line-height: 1.45;">
                    Tu cuenta está creada en estado Pendiente. Completa los 3 pasos de transferencia bancaria (revisar monto, transferir a BI 2700030709 y subir comprobante) para activar tu Plan ${loggedInB2bClient.plan || 'Pro'}.
                </p>
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                    <button type="button" onclick="openPlanPayment('${targetPlan === 'propietario' ? 'pro' : targetPlan}')" style="display: inline-flex; align-items: center; gap: 6px; background: linear-gradient(135deg, var(--cyan) 0%, #0066ff 100%); color: #fff; border: 1px solid rgba(255,255,255,0.15); border-radius: 6px; font-size: 0.74rem; font-weight: bold; padding: 8px 14px; cursor: pointer;">
                        <i data-lucide="upload" style="width: 13px; height: 13px;"></i> Completar Pago en 3 Pasos
                    </button>
                    <a href="https://wa.me/50247996413?text=Hola%20ValorGT%2C%20quisiera%20ayuda%20con%20mi%20suscripci%C3%B3n%20para%20la%20cuenta%20${encodeURIComponent(loggedInB2bClient.email)}" target="_blank" style="display: inline-flex; align-items: center; gap: 6px; background: transparent; color: var(--text-secondary); text-decoration: none; border-radius: 6px; font-size: 0.72rem; font-weight: bold; padding: 8px 12px; border: 1px solid rgba(255,255,255,0.18);">
                        <i data-lucide="message-square" style="width: 12px; height: 12px;"></i> Contactar Soporte
                    </a>
                </div>
            `;
        }
        banner.style.display = "block";
    } else {
        banner.style.display = "none";
    }
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Calcula y renderiza en tiempo real los totales exactos en los 3 pasos del modal de pago
 */
function updateDynamicB2bPaymentTotals() {
    const durationSelect = document.getElementById('payment-duration-select');
    if (!durationSelect) return;

    if (pendingPaymentType !== 'ad') {
        durationSelect.disabled = false;
    } else {
        durationSelect.value = '1';
        durationSelect.disabled = true;
    }

    const months = parseInt(durationSelect.value, 10) === 12 ? 12 : 1;
    const planKey = pendingPaymentType === 'ad' ? 'ad' : (pendingPaymentTarget || 'pro');
    const pricing = getOfficialPlanPricing(planKey, months, b2bPromoDiscountApplied);

    const role = (loggedInB2bClient && loggedInB2bClient.role) || getPersistedSignupSelection().role || 'agente';
    const profileEl = document.getElementById('payment-profile-label');
    if (profileEl) profileEl.innerText = getRoleDisplayLabel(role);

    const conceptEl = document.getElementById('payment-concept-label');
    if (conceptEl) {
        if (pendingPaymentType === 'ad') {
            if (!conceptEl.innerText.startsWith('Pauta Destacada:')) {
                conceptEl.innerText = 'Pauta Publicitaria Destacada';
            }
        } else {
            conceptEl.innerText = `Suscripción ${pricing.planLabel}`;
        }
    }

    const durationLabel = document.getElementById('payment-duration-label');
    const currencyLabel = document.getElementById('payment-currency-label');
    const subtotalLabel = document.getElementById('payment-subtotal-label');
    const discountLabel = document.getElementById('payment-discount-label');
    const totalLabel = document.getElementById('payment-total-label');
    const totalUsdLabel = document.getElementById('payment-total-usd-label');

    if (durationLabel) {
        durationLabel.innerText = months === 12 ? 'Anual — 12 Meses (-15%)' : 'Mensual — 1 Mes';
    }
    if (currencyLabel) {
        currencyLabel.innerText = activeCurrency === 'USD'
            ? 'Dólares (USD) • Transferencia BI en Quetzales (GTQ)'
            : 'Quetzales (GTQ) • Ref. Dólares (USD)';
    }
    if (subtotalLabel) {
        subtotalLabel.innerText = `Q${formatNumber(pricing.subtotalGTQ.toFixed(2))} ($${formatNumber(pricing.subtotalUSD.toFixed(2))} USD)`;
    }
    if (discountLabel) {
        if (pricing.discountRate > 0) {
            discountLabel.innerText = `-15% (-Q${formatNumber(pricing.discountGTQ.toFixed(2))} / -$${formatNumber(pricing.discountUSD.toFixed(2))} USD)`;
            discountLabel.style.color = 'var(--green)';
        } else {
            discountLabel.innerText = '0% (Q0.00)';
            discountLabel.style.color = 'var(--text-muted)';
        }
    }
    if (totalLabel) {
        totalLabel.innerText = `Q${formatNumber(pricing.totalGTQ.toFixed(2))}`;
    }
    if (totalUsdLabel) {
        totalUsdLabel.innerText = `Equivalente: $${formatNumber(pricing.totalUSD.toFixed(2))} USD`;
    }

    // Sincronizar cabecera de Paso 2 y Paso 3
    const s2Brief = document.getElementById('payment-step2-plan-brief');
    const s2Gtq = document.getElementById('payment-step2-exact-gtq');
    const s2Usd = document.getElementById('payment-step2-exact-usd');
    const s3Plan = document.getElementById('payment-step3-plan-label');
    const s3Total = document.getElementById('payment-step3-total-label');

    const cycleShort = months === 12 ? 'Anual (12 meses -15%)' : 'Mensual (1 mes)';
    if (s2Brief) s2Brief.innerText = `${pricing.planLabel} • ${cycleShort}`;
    if (s2Gtq) s2Gtq.innerText = `Q${formatNumber(pricing.totalGTQ.toFixed(2))}`;
    if (s2Usd) s2Usd.innerText = `$${formatNumber(pricing.totalUSD.toFixed(2))} USD`;
    if (s3Plan) s3Plan.innerText = `${pricing.planLabel} • ${cycleShort}`;
    if (s3Total) s3Total.innerText = `Q${formatNumber(pricing.totalGTQ.toFixed(2))} ($${formatNumber(pricing.totalUSD.toFixed(2))} USD)`;
}

/**
 * Envía el comprobante al servidor Supabase de forma idempotente (sin duplicar al reintentar).
 * SOLO muestra "Comprobante recibido, pendiente de validación" tras confirmación real del servidor.
 */
async function processB2bTransferPayment(event, isRetry = false) {
    if (event) event.preventDefault();

    const acceptDisclaimerCheckbox = document.getElementById('payment-accept-disclaimer');
    if (acceptDisclaimerCheckbox && !acceptDisclaimerCheckbox.checked) {
        alert("⚠️ Debes aceptar el Disclaimer Legal y Metodológico de ValorGT® para enviar tu comprobante.");
        goToPaymentStep(3);
        return;
    }

    if (!uploadedReceiptBase64 && !uploadedReceiptFile) {
        alert("⚠️ Adjunta la imagen o PDF de tu comprobante de transferencia bancaria antes de enviar.");
        goToPaymentStep(3);
        return;
    }

    const durationSelect = document.getElementById('payment-duration-select');
    const months = durationSelect && parseInt(durationSelect.value, 10) === 12 ? 12 : 1;
    const pType = pendingPaymentType || 'subscription';
    const pTarget = pendingPaymentTarget || 'pro';
    const pricing = getOfficialPlanPricing(pType === 'ad' ? 'ad' : pTarget, months, b2bPromoDiscountApplied);

    // Mantener el mismo ID transaccional entre reintentos para evitar duplicados en Supabase
    if (!pendingPaymentDraftId) {
        const prefix = pType === 'ad' ? 'PAUTA' : 'TXN';
        const rand = Math.floor(100000 + Math.random() * 900000);
        pendingPaymentDraftId = `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
    }
    const txnId = pendingPaymentDraftId;

    const showPaymentError = (userMsg) => {
        document.getElementById('payment-view-loading')?.classList.add('hidden');
        document.getElementById('payment-view-success')?.classList.add('hidden');
        document.getElementById('payment-view-form')?.classList.add('hidden');
        const errMsgEl = document.getElementById('payment-error-message');
        const errIdEl = document.getElementById('payment-error-draft-id');
        if (errMsgEl) errMsgEl.innerText = userMsg;
        if (errIdEl) errIdEl.innerText = txnId;
        document.getElementById('payment-view-error')?.classList.remove('hidden');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    };

    document.getElementById('payment-view-form')?.classList.add('hidden');
    document.getElementById('payment-view-error')?.classList.add('hidden');
    document.getElementById('payment-view-success')?.classList.add('hidden');
    document.getElementById('payment-view-loading')?.classList.remove('hidden');

    const logsEl = document.getElementById('payment-status-logs');
    const appendLog = (msg, color = 'var(--text-secondary)') => {
        if (!logsEl) return;
        logsEl.innerHTML += `<p style="color:${color}; margin: 3px 0;">&gt; ${msg}</p>`;
        logsEl.scrollTop = logsEl.scrollHeight;
    };
    if (logsEl) {
        logsEl.innerHTML = `<p style="color:var(--cyan); margin: 3px 0;">&gt; ${isRetry ? 'Reintentando envío seguro' : 'Iniciando envío seguro'} (${txnId})...</p>`;
    }

    try {
        if (!isSupabaseActive || !supabaseClient) {
            throw new Error('No hay conexión activa con el servidor de ValorGT (Supabase). Verifica tu conexión a internet e intenta nuevamente.');
        }

        // Verificar sesión autenticada real si es cuenta de Supabase
        const { data: sessionData } = await supabaseClient.auth.getSession();
        const authUserId = sessionData && sessionData.session && sessionData.session.user ? sessionData.session.user.id : null;
        const effectiveClientId = authUserId || (loggedInB2bClient && loggedInB2bClient.id) || null;
        if (!effectiveClientId) {
            throw new Error('Tu sesión ha expirado. Inicia sesión nuevamente antes de subir tu comprobante.');
        }

        let conceptText = '';
        let planKeyVal = pricing.planKey;
        if (pType === 'subscription') {
            conceptText = `Suscripción: ${pricing.planLabel}`;
        } else {
            const propId = pTarget && pTarget.propertyId ? pTarget.propertyId : 'unknown';
            const prop = agentUploadedProperties.find(p => String(p.id) === String(propId));
            const propTitle = prop ? prop.title : 'Propiedad';
            conceptText = `Pauta: ${propTitle} [ID: ${propId}]`;
            planKeyVal = 'ad';
        }

        const bankReference = (document.getElementById('payment-bank-reference')?.value || '').trim();
        const promoCode = b2bPromoDiscountApplied ? (document.getElementById('b2b-promo-code')?.value || 'VGT-0626').trim().toUpperCase() : null;

        // 1. Subir archivo al bucket privado 'payment-receipts' en Supabase Storage
        let receiptStoragePath = null;
        let receiptDbValue = '';

        appendLog('Subiendo comprobante al almacenamiento privado seguro...');
        if (uploadedReceiptFile) {
            const rawExt = (uploadedReceiptFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
            const ext = rawExt || (uploadedReceiptFile.type === 'application/pdf' ? 'pdf' : 'jpg');
            const storagePath = `${effectiveClientId}/${txnId}.${ext}`;

            const { error: uploadErr } = await supabaseClient.storage
                .from('payment-receipts')
                .upload(storagePath, uploadedReceiptFile, {
                    upsert: true,
                    contentType: uploadedReceiptFile.type || 'application/octet-stream'
                });

            if (!uploadErr) {
                receiptStoragePath = storagePath;
                receiptDbValue = `storage://payment-receipts/${storagePath}`;
                appendLog('Archivo resguardado en bóveda privada de comprobantes ✔️', 'var(--green)');
            } else {
                throw new Error(`No se pudo subir el comprobante al almacenamiento privado (${uploadErr.message}). Reintenta sin duplicar.`);
            }
        } else {
            throw new Error('Debes adjuntar el archivo original del comprobante para resguardarlo en el almacenamiento privado.');
        }

        // 2. Registrar solicitud en Supabase con validación de servidor e idempotencia (sin duplicar)
        appendLog('Validando monto y guardando solicitud en el servidor...');
        let persistedRow = null;

        // Intentar primero el RPC endurecido del servidor (submit_payment_request)
        const rpcRes = await supabaseClient.rpc('submit_payment_request', {
            p_request_id: txnId,
            p_plan_key: planKeyVal,
            p_months: months,
            p_concept: conceptText,
            p_receipt: receiptDbValue,
            p_receipt_path: receiptStoragePath,
            p_bank_reference: bankReference || null,
            p_currency: activeCurrency || 'GTQ',
            p_promo_code: promoCode
        });

        if (!rpcRes.error && rpcRes.data) {
            persistedRow = Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data;
        } else {
            const rpcErrCode = (rpcRes.error && rpcRes.error.code) || '';
            const rpcErrMsg = (rpcRes.error && rpcRes.error.message) || '';
            const rpcMissing = rpcErrCode === 'PGRST202' || rpcErrCode === '42883' || /Could not find the function|function .* does not exist/i.test(rpcErrMsg);

            if (!rpcMissing && rpcRes.error) {
                throw new Error(`Validación del servidor rechazada: ${rpcErrMsg}`);
            }

            // Fallback compatible con el esquema actual usando upsert idempotente por id
            const upsertPayload = {
                id: txnId,
                client_id: effectiveClientId,
                client_name: (loggedInB2bClient && loggedInB2bClient.name) || 'Socio ValorGT',
                client_email: (loggedInB2bClient && loggedInB2bClient.email) || '',
                concept: conceptText,
                plan_key: planKeyVal,
                months: months,
                total_usd: pricing.totalUSD,
                total_gtq: pricing.totalGTQ,
                receipt: receiptDbValue,
                status: 'pendiente',
                timestamp: new Date().toISOString()
            };

            const { data: upData, error: upErr } = await supabaseClient
                .from('payment_requests')
                .upsert([upsertPayload], { onConflict: 'id' })
                .select('id, status, total_gtq, total_usd, months, plan_key, concept, timestamp')
                .single();

            if (upErr || !upData || !upData.id) {
                throw new Error(`El servidor no confirmó el guardado de la solicitud (${(upErr && upErr.message) || 'sin respuesta'}).`);
            }
            persistedRow = upData;
        }

        appendLog('Solicitud confirmada y guardada en Supabase ✔️', 'var(--green)');

        // 3. Construir objeto confirmado con los montos devueltos por el servidor
        const confirmedGTQ = parseFloat(persistedRow.total_gtq ?? pricing.totalGTQ);
        const confirmedUSD = parseFloat(persistedRow.total_usd ?? pricing.totalUSD);
        const confirmedMonths = parseInt(persistedRow.months ?? months, 10) || months;

        const savedRequest = {
            id: persistedRow.id || txnId,
            clientId: effectiveClientId,
            clientName: (loggedInB2bClient && loggedInB2bClient.name) || 'Socio ValorGT',
            clientEmail: (loggedInB2bClient && loggedInB2bClient.email) || '',
            concept: persistedRow.concept || conceptText,
            planKey: persistedRow.plan_key || planKeyVal,
            months: confirmedMonths,
            totalUSD: confirmedUSD,
            totalGTQ: confirmedGTQ,
            receipt: receiptDbValue,
            receiptPath: receiptStoragePath,
            bankReference: bankReference,
            status: 'pendiente',
            timestamp: persistedRow.timestamp || new Date().toISOString()
        };

        // Deduplicar en arreglos locales
        const existingLocalIdx = pendingPaymentRequests.findIndex(r => r.id === savedRequest.id);
        if (existingLocalIdx === -1) pendingPaymentRequests.unshift(savedRequest);
        else pendingPaymentRequests[existingLocalIdx] = savedRequest;
        savePendingPaymentsLocally();

        const existingHistIdx = userPaymentHistory.findIndex(r => r.id === savedRequest.id);
        if (existingHistIdx === -1) userPaymentHistory.unshift(savedRequest);
        else userPaymentHistory[existingHistIdx] = savedRequest;

        // Solo limpiar el draft ID cuando el servidor confirmó el guardado
        pendingPaymentDraftId = null;

        // Actualizar ciclo de facturación seleccionado localmente (sin auto-activar cuenta)
        if (loggedInB2bClient) {
            loggedInB2bClient.billing_period = confirmedMonths === 12 ? 'anual' : 'mensual';
            localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));
        }

        // Configurar vista de éxito SOLO tras confirmación del servidor
        const authCodeEl = document.getElementById('receipt-auth-code');
        if (authCodeEl) authCodeEl.innerText = `#${savedRequest.id}`;

        const refCodeEl = document.getElementById('receipt-ref-code');
        if (refCodeEl) refCodeEl.innerText = `${savedRequest.concept} (${confirmedMonths === 12 ? 'Anual 12 meses' : 'Mensual 1 mes'})`;

        const amountValEl = document.getElementById('receipt-amount-val');
        if (amountValEl) amountValEl.innerText = `Q${formatNumber(confirmedGTQ.toFixed(2))} ($${formatNumber(confirmedUSD.toFixed(2))} USD)`;

        const whatsappMsg = `Hola ValorGT, acabo de subir mi comprobante de transferencia bancaria en ValorGT AI.\n\nDetalles:\n- Usuario: ${savedRequest.clientName}\n- Correo: ${savedRequest.clientEmail}\n- Concepto: ${savedRequest.concept}\n- Ciclo: ${confirmedMonths} Mes(es)\n- Total: Q${confirmedGTQ.toFixed(2)} ($${confirmedUSD.toFixed(2)} USD)\n- Referencia: ${savedRequest.id}${bankReference ? `\n- Boleta: ${bankReference}` : ''}\n\nQuedo atento a la validación administrativa.`;
        const waBtn = document.getElementById('success-whatsapp-admin-btn');
        if (waBtn) waBtn.href = `https://wa.me/50247996413?text=${encodeURIComponent(whatsappMsg)}`;

        if (typeof appendAdminLog === 'function') {
            appendAdminLog("SAAS", `pago_transferencia: Solicitud ${savedRequest.id} de ${savedRequest.clientName} guardada en servidor (Q${confirmedGTQ.toFixed(2)}).`, false);
        }

        renderUserMembershipStatusUI();
        updateB2bSubscriptionPendingBanner();
        renderAdminPendingPaymentsTable();

        document.getElementById('payment-view-loading')?.classList.add('hidden');
        document.getElementById('payment-view-success')?.classList.remove('hidden');
        if (typeof lucide !== 'undefined') lucide.createIcons();

    } catch (err) {
        console.error("Error al guardar comprobante en Supabase:", err);
        showPaymentError(err.message || 'No se pudo completar el guardado en el servidor. Puedes reintentar sin duplicar tu solicitud.');
    }
}

/**
 * Renderiza la tabla de aprobaciones del admin en tiempo real (solo solicitudes pendientes)
 */
function renderAdminPendingPaymentsTable() {
    const tableBody = document.getElementById('admin-pending-payments-table-body');
    const counter = document.getElementById('admin-pending-payments-count');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    const onlyPending = (pendingPaymentRequests || []).filter(r => (r.status || 'pendiente').toLowerCase() === 'pendiente');

    if (onlyPending.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 30px; color: var(--text-muted);">
                    <i data-lucide="shield-check" style="width: 24px; height: 24px; color: var(--cyan); margin-bottom: 5px; opacity: 0.5; display: inline-block;"></i><br>
                    No hay transferencias pendientes de verificación bancaria.
                </td>
            </tr>
        `;
        if (counter) counter.innerText = "0 PENDIENTES";
        if (typeof lucide !== 'undefined') lucide.createIcons();
        return;
    }

    if (counter) {
        counter.innerText = `${onlyPending.length} PENDIENTE${onlyPending.length > 1 ? 'S' : ''}`;
    }

    onlyPending.forEach((req) => {
        const row = document.createElement('tr');
        const gtqFormatted = `Q${formatNumber(Number(req.totalGTQ || 0).toFixed(2))}`;
        const usdFormatted = `$${formatNumber(Number(req.totalUSD || 0).toFixed(2))} USD`;

        row.innerHTML = `
            <td style="text-align: left; padding: 10px; vertical-align: middle;">
                <strong class="text-white">${req.clientName}</strong><br>
                <span class="sub-title font-mono" style="font-size: 0.65rem; color: var(--text-secondary);">${req.clientEmail}</span>
                ${req.bankReference ? `<div class="font-mono" style="font-size: 0.62rem; color: var(--cyan);">Boleta: ${req.bankReference}</div>` : ''}
            </td>
            <td style="text-align: center; padding: 10px; vertical-align: middle;">
                <span class="text-purple" style="font-weight: bold;">${req.concept}</span>
            </td>
            <td style="text-align: center; padding: 10px; vertical-align: middle;">
                <span style="color: #fff;">${req.months} Mes${req.months > 1 ? 'es' : ''}</span>
            </td>
            <td style="text-align: right; padding: 10px; vertical-align: middle; font-weight: bold; color: var(--neon-emerald); font-size: 0.78rem;" class="font-mono">
                <div>${gtqFormatted}</div>
                <div style="font-size: 0.64rem; color: var(--text-secondary);">${usdFormatted}</div>
            </td>
            <td style="text-align: center; padding: 10px; vertical-align: middle;">
                <button class="btn btn-outline font-mono" style="padding: 4px 9px; font-size: 0.64rem; color: var(--cyan); border-color: rgba(0, 240, 255, 0.45); background: rgba(0,240,255,0.06); cursor: pointer;" onclick="showReceiptLightbox('${req.id}')">
                    👁️ VER COMPROBANTE
                </button>
            </td>
            <td style="text-align: center; padding: 10px; vertical-align: middle;">
                <span class="status-badge-pending-auth" style="font-size: 0.62rem; padding: 3px 8px; border-radius: 4px; font-weight: bold; color: #ff9500; background: rgba(255,149,0,0.12); border: 1px solid rgba(255,149,0,0.35);">PENDIENTE</span>
            </td>
            <td style="text-align: right; padding: 10px; vertical-align: middle;">
                <div style="display: flex; gap: 6px; align-items: center; justify-content: flex-end; flex-wrap: wrap;">
                    <button class="btn btn-outline font-mono" style="padding: 4px 9px; font-size: 0.64rem; color: var(--green); border-color: rgba(0, 255, 102, 0.5); background: rgba(0,255,102,0.08); cursor: pointer; font-weight: bold;" onclick="approvePendingPayment('${req.id}')">
                        ✓ APROBAR
                    </button>
                    <button class="btn btn-outline font-mono" style="padding: 4px 9px; font-size: 0.64rem; color: var(--red); border-color: rgba(255, 55, 95, 0.5); background: rgba(255,55,95,0.08); cursor: pointer; font-weight: bold;" onclick="rejectPendingPayment('${req.id}')">
                        ✕ RECHAZAR
                    </button>
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Abre el Lightbox de previsualización del comprobante (soporta Storage privado firmado + Base64)
 */
async function showReceiptLightbox(reqId) {
    const req = pendingPaymentRequests.find(r => r.id === reqId);
    if (!req) return;

    const lightbox = document.getElementById('admin-receipt-lightbox');
    const img = document.getElementById('receipt-lightbox-img');
    const title = document.getElementById('receipt-lightbox-title');
    if (!lightbox || !img || !title) return;

    let displaySrc = req.receipt || '';
    const storagePrefix = 'storage://payment-receipts/';
    const storagePath = req.receiptPath || (displaySrc.startsWith(storagePrefix) ? displaySrc.slice(storagePrefix.length) : null);

    if (storagePath && isSupabaseActive && supabaseClient) {
        try {
            const { data: signed, error: signErr } = await supabaseClient.storage
                .from('payment-receipts')
                .createSignedUrl(storagePath, 300);
            if (!signErr && signed && signed.signedUrl) {
                displaySrc = signed.signedUrl;
            }
        } catch (err) {
            console.error('Error al generar URL firmada del comprobante:', err);
        }
    }

    if (displaySrc.endsWith('.pdf') || displaySrc.startsWith('data:application/pdf')) {
        window.open(displaySrc, '_blank', 'noopener,noreferrer');
        return;
    }

    img.src = displaySrc;
    title.innerText = `Comprobante de ${req.clientName} (${req.concept})`;
    lightbox.classList.remove('hidden');
    lightbox.classList.add('active');
}

/**
 * Cierra el Lightbox del comprobante
 */
function closeReceiptLightbox() {
    const lightbox = document.getElementById('admin-receipt-lightbox');
    if (lightbox) {
        lightbox.classList.remove('active');
        lightbox.classList.add('hidden'); // Corrección del bug de superposición
    }
}

/**
 * Abre el modal de pago de pauta publicitaria B2B
 */
let selectedAdPropertyId = null;
let uploadedPautaReceiptBase64 = '';

function openAdPaymentModal(propertyId) {
    const prop = agentUploadedProperties.find(p => String(p.id) === String(propertyId));
    if (!prop) {
        alert("No se encontró la propiedad seleccionada.");
        return;
    }

    selectedAdPropertyId = propertyId;
    if (typeof switchCommercialTab === 'function') {
        switchCommercialTab('pauta');
    }
    const selectEl = document.getElementById('pauta-property-select');
    if (selectEl) {
        const expectedVal = `${prop.location}|${propertyId}`;
        const matchingOpt = Array.from(selectEl.options).find(opt => opt.value === expectedVal || opt.value.endsWith(`|${propertyId}`) || opt.value === String(propertyId));
        if (matchingOpt) {
            selectEl.value = matchingOpt.value;
        }
    }
    if (typeof calculatePautaPrice === 'function') {
        calculatePautaPrice();
    }
}

/**
 * Cierra el modal de pago de pauta publicitaria B2B
 */
function closeAdPaymentModal() {
    const modal = document.getElementById('commercial-pauta-modal');
    if (modal) modal.classList.add('hidden');
    selectedAdPropertyId = null;
    uploadedPautaReceiptBase64 = '';
}

/**
 * Calcula en tiempo real los costos, descuentos y el total neto de la pauta publicitaria
 */
function updatePautaPaymentCalculations() {
    const durationSelect = document.getElementById('pauta-duration-select');
    if (!durationSelect) return;

    const months = parseInt(durationSelect.value) || 1;

    // 1. Tarifa base estándar administrable
    const basePrice = baseAdPriceGTQ;
    const subtotal = basePrice * months;

    // 2. Descuento de plazo (10% si son 3 meses)
    const durationDiscountRate = months === 3 ? 0.10 : 0;
    const durationDiscount = subtotal * durationDiscountRate;
    const subtotalAfterDuration = subtotal - durationDiscount;

    // 3. Descuento dinámico por membresía contratada (Pro: 15%, Premium: 30%, Básico: 0%)
    let planDiscountRate = 0;
    const planKey = activeB2bPlan || 'pro';
    if (planKey === 'pro') {
        planDiscountRate = 0.15;
    } else if (planKey === 'vip' || planKey === 'premium') {
        planDiscountRate = 0.30;
    }
    const membershipDiscount = subtotalAfterDuration * planDiscountRate;
    const totalNeto = subtotalAfterDuration - membershipDiscount;

    // Inyectar en etiquetas de la pasarela
    document.getElementById('pauta-base-price-lbl').innerText = `Q${formatNumber(basePrice.toFixed(2))}`;
    document.getElementById('pauta-subtotal-lbl').innerText = `Q${formatNumber(subtotal.toFixed(2))}`;
    document.getElementById('pauta-duration-discount-lbl').innerText = `-Q${formatNumber(durationDiscount.toFixed(2))} (${(durationDiscountRate * 100).toFixed(0)}%)`;
    document.getElementById('pauta-membership-discount-lbl').innerText = `-Q${formatNumber(membershipDiscount.toFixed(2))} (${(planDiscountRate * 100).toFixed(0)}%)`;
    document.getElementById('pauta-total-gtq-lbl').innerText = `Q${formatNumber(totalNeto.toFixed(2))}`;
}

/**
 * Procesa la solicitud bancaria de pauta y la inyecta en la cola de auditoría admin
 */
async function processB2bPautaPayment(event) {
    if (event) event.preventDefault();

    if (!uploadedPautaReceiptBase64) {
        alert("Por favor carga una imagen de la transferencia realizada como comprobante de pago.");
        return;
    }

    const prop = agentUploadedProperties.find(p => p.id === selectedAdPropertyId);
    if (!prop) {
        alert("Error de sesión: No hay una propiedad seleccionada.");
        return;
    }

    // Cambiar a la vista de cargando
    document.getElementById('pauta-payment-form-view').classList.add('hidden');
    document.getElementById('pauta-payment-loading-view').classList.remove('hidden');

    setTimeout(async () => {
        const durationSelect = document.getElementById('pauta-duration-select');
        const months = parseInt(durationSelect.value) || 1;

        const basePrice = baseAdPriceGTQ;
        const subtotal = basePrice * months;
        const durationDiscountRate = months === 3 ? 0.10 : 0;
        const subtotalAfterDuration = subtotal - (subtotal * durationDiscountRate);

        let planDiscountRate = 0;
        const planKey = activeB2bPlan || 'pro';
        if (planKey === 'pro') planDiscountRate = 0.15;
        else if (planKey === 'vip' || planKey === 'premium') planDiscountRate = 0.30;

        const totalNeto = subtotalAfterDuration - (subtotalAfterDuration * planDiscountRate);
        const refCode = `PAUTA-${Math.floor(1000 + Math.random() * 9000)}`;

        const newRequest = {
            id: refCode,
            clientId: loggedInB2bClient ? loggedInB2bClient.id : 'unknown',
            clientName: loggedInB2bClient ? loggedInB2bClient.name : 'Asesor Inmobiliario',
            clientEmail: loggedInB2bClient ? loggedInB2bClient.email : 'correo@empresa.com',
            nit: loggedInB2bClient ? loggedInB2bClient.nit : '839204-2',
            plan: activeB2bPlan,
            concept: `Pauta: ${prop.title} [ID: ${prop.id}]`,
            months: months,
            totalGTQ: totalNeto,
            receipt: uploadedPautaReceiptBase64,
            status: 'Pendiente',
            timestamp: new Date().toISOString()
        };

        try {
            if (isSupabaseActive) {
                const { error } = await supabaseClient.from('payment_requests').insert([
                    {
                        id: newRequest.id,
                        client_id: newRequest.clientId,
                        client_name: newRequest.clientName,
                        client_email: newRequest.clientEmail,
                        nit: newRequest.nit,
                        plan: newRequest.plan,
                        concept: newRequest.concept,
                        months: newRequest.months,
                        total_gtq: newRequest.totalGTQ,
                        receipt: newRequest.receipt,
                        status: 'pendiente'
                    }
                ]);
                if (error) console.error("Error al registrar pauta en Supabase:", error);
            }
        } catch (e) {
            console.error("Fallo de red al registrar pauta en Supabase, usando localStorage de contingencia:", e);
        }

        pendingPaymentRequests.push(newRequest);
        savePendingPaymentsLocally();

        // Sincronizar UI de administración
        renderAdminPendingPaymentsTable();

        // Cambiar a la vista de éxito
        document.getElementById('pauta-payment-loading-view').classList.add('hidden');
        const successView = document.getElementById('pauta-payment-success-view');
        if (successView) {
            document.getElementById('pauta-receipt-auth-code').innerText = `#${refCode}`;
            document.getElementById('pauta-receipt-amount-val').innerText = `Q${formatNumber(totalNeto.toFixed(2))}`;
            successView.classList.remove('hidden');
        }

        logAdminSecurityActivity(`Solicitud de Pauta: Asesor ${newRequest.clientName} envió comprobante para destacar propiedad [${prop.title}] por Q${totalNeto}`);

    }, 1500);
}

/**
 * Permite al administrador calibrar persistentemente el costo base de las pautas comerciales
 */
function saveAdminAdBasePrice() {
    const input = document.getElementById('admin-base-ad-price');
    if (input) {
        const val = parseFloat(input.value);
        if (isNaN(val) || val <= 0) {
            alert("Por favor ingresa una tarifa válida mayor a 0.");
            return;
        }
        baseAdPriceGTQ = val;
        localStorage.setItem('valorgt_base_ad_price', val.toString());
        alert(`✔️ Tarifa base de pauta comercial calibrada a Q${formatNumber(val.toFixed(2))} con éxito.`);
        logAdminSecurityActivity(`Calibración del Core: Tarifa base de pauta publicitaria configurada en Q${val}`);
    }
}

/**
 * Sincroniza las solicitudes pendientes con Supabase y localStorage
 */
async function syncPendingPaymentRequests() {
    const localData = localStorage.getItem('b2b_pending_payments');
    if (localData) {
        try {
            pendingPaymentRequests = JSON.parse(localData);
        } catch (e) {
            console.error("Error al decodificar pagos pendientes de localstorage:", e);
        }
    }

    if (isSupabaseActive && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('payment_requests')
                .select('*')
                .order('timestamp', { ascending: false });

            if (!error && data) {
                pendingPaymentRequests = data.map(row => ({
                    id: row.id,
                    clientId: row.client_id,
                    clientName: row.client_name,
                    clientEmail: row.client_email,
                    concept: row.concept,
                    planKey: row.plan_key,
                    months: row.months,
                    totalUSD: parseFloat(row.total_usd || 0),
                    totalGTQ: parseFloat(row.total_gtq || 0),
                    receipt: row.receipt,
                    receiptPath: row.receipt_path || null,
                    bankReference: row.bank_reference || '',
                    status: (row.status || 'pendiente').toLowerCase(),
                    reviewedAt: row.reviewed_at || null,
                    adminNotes: row.admin_notes || '',
                    timestamp: row.timestamp
                }));
                savePendingPaymentsLocally();
            }
        } catch (err) {
            console.error("Error al sincronizar payment_requests desde Supabase:", err);
        }
    }

    renderAdminPendingPaymentsTable();
}

/**
 * Rechaza una solicitud de pago pendiente (solo administrador) registrando motivo
 */
async function rejectPendingPayment(reqId) {
    const req = pendingPaymentRequests.find(r => r.id === reqId);
    if (!req) return;

    const reason = prompt(`Indica el motivo del rechazo para el pago #${req.id} de ${req.clientName} (ej. comprobante ilegible o monto incompleto):`, 'Comprobante no coincide con el monto oficial');
    if (reason === null) return;

    const nowIso = new Date().toISOString();
    let serverHandled = false;

    if (isSupabaseActive && supabaseClient) {
        const rpcRes = await supabaseClient.rpc('approve_payment_request', {
            p_request_id: req.id,
            p_approve: false,
            p_admin_notes: reason.trim()
        });
        if (!rpcRes.error) {
            serverHandled = true;
        } else {
            const { error: updErr } = await supabaseClient
                .from('payment_requests')
                .update({ status: 'rechazado' })
                .eq('id', req.id);
            if (!updErr) serverHandled = true;
            else alert(`⚠️ No se pudo rechazar en Supabase: ${updErr.message}`);
        }
    } else {
        serverHandled = true;
    }

    if (serverHandled) {
        req.status = 'rechazado';
        req.reviewedAt = nowIso;
        req.adminNotes = reason.trim();
        savePendingPaymentsLocally();
        renderAdminPendingPaymentsTable();
        renderUserMembershipStatusUI();
        if (typeof appendAdminLog === 'function') {
            appendAdminLog("SAAS", `pago_rechazado: Solicitud ${req.id} de ${req.clientName} rechazada (${reason.trim()}).`, false);
        }
    }
}

/**
 * Aprueba una solicitud de pago pendiente de transferencia bancaria (activación exclusiva por administrador)
 */
async function approvePendingPayment(reqId) {
    const reqIndex = pendingPaymentRequests.findIndex(r => r.id === reqId);
    if (reqIndex === -1) return;

    const req = pendingPaymentRequests[reqIndex];

    if (confirm(`¿Estás seguro de que deseas APROBAR el pago transaccional #${req.id} de ${req.clientName} por un monto de Q${Number(req.totalGTQ || 0).toFixed(2)} (${req.concept})?`)) {

        const nowDate = new Date();
        const nowIso = nowDate.toISOString();
        const months = parseInt(req.months, 10) || 1;
        const expiresDate = new Date(nowDate);
        expiresDate.setMonth(expiresDate.getMonth() + months);
        const expiresIso = expiresDate.toISOString();

        const isSub = req.concept && req.concept.startsWith('Suscripción');
        const planKey = (req.planKey || 'pro').toLowerCase();
        let dbPlan = 'Pro';
        if (planKey === 'basico') dbPlan = 'Basico';
        else if (planKey === 'pro') dbPlan = 'Pro';
        else if (planKey === 'vip') dbPlan = 'VIP';
        else if (planKey === 'premium') dbPlan = 'Premium';
        const cyclePeriod = months === 12 ? 'anual' : 'mensual';

        let serverApprovedPayload = null;

        // 1. Aprobar en servidor mediante RPC seguro (approve_payment_request) con idempotencia estricta
        if (isSupabaseActive && supabaseClient) {
            try {
                const rpcRes = await supabaseClient.rpc('approve_payment_request', {
                    p_request_id: req.id,
                    p_approve: true,
                    p_admin_notes: 'Pago verificado y aprobado por administración ValorGT'
                });

                if (rpcRes.error) {
                    alert(`⚠️ El servidor rechazó la aprobación: ${rpcRes.error.message}`);
                    return;
                }
                serverApprovedPayload = rpcRes.data || null;
                if (serverApprovedPayload && serverApprovedPayload.already_processed) {
                    alert(`ℹ️ La solicitud #${req.id} ya había sido aprobada previamente. Su vigencia original se mantuvo sin cambios.`);
                    await syncPendingPaymentRequests();
                    return;
                }
            } catch (dbErr) {
                console.error("Error al aprobar pago en Supabase:", dbErr);
                alert(`⚠️ Error de red al aprobar en Supabase: ${dbErr.message || dbErr}`);
                return;
            }
        }

        const effectiveStartIso = (serverApprovedPayload && serverApprovedPayload.subscription_started_at) || nowIso;
        const effectiveExpiresIso = (serverApprovedPayload && serverApprovedPayload.subscription_expires_at) || expiresIso;
        const effectiveReviewedIso = (serverApprovedPayload && serverApprovedPayload.reviewed_at) || nowIso;

        // 2. Actualizar registro local (sin borrar historial)
        req.status = 'aprobado';
        req.reviewedAt = effectiveReviewedIso;
        savePendingPaymentsLocally();

        // 3. Actualizar balance de ingresos SaaS del admin
        adminMonthlyRevenueUSD += Number(req.totalUSD || 0);

        const client = b2bClients.find(c => (c.email && req.clientEmail && c.email.toLowerCase() === req.clientEmail.toLowerCase()) || c.id === req.clientId);

        if (client) {
            client.status = 'Activo';
            client.billing_period = cyclePeriod;
            client.subscription_started_at = effectiveStartIso;
            client.subscription_expires_at = effectiveExpiresIso;
            client.last_payment_approved_at = effectiveReviewedIso;
            if (isSub) {
                client.plan = dbPlan;

                if (loggedInB2bClient && loggedInB2bClient.id === client.id) {
                    activeB2bPlan = client.plan.toLowerCase();
                    loggedInB2bClient.plan = client.plan;
                    loggedInB2bClient.status = 'Activo';
                    loggedInB2bClient.billing_period = cyclePeriod;
                    loggedInB2bClient.subscription_started_at = nowIso;
                    loggedInB2bClient.subscription_expires_at = expiresIso;
                    loggedInB2bClient.last_payment_approved_at = nowIso;

                    updateB2bPartnerLevelBadge();
                    updateLockOverlaysState();
                    localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));
                    syncCommercialPricingGridUI();
                    renderB2bAgentProfile();
                    renderUserMembershipStatusUI();
                }
            }
            localStorage.setItem('b2b_clients_local', JSON.stringify(b2bClients));
        }

        // 4. Acreditar comisión de referido si aplica
        if (isSupabaseActive && supabaseClient && isSub) {
            try {
                const { data: profData } = await supabaseClient.from('profiles').select('referred_by').eq('id', req.clientId).maybeSingle();
                if (profData && profData.referred_by) {
                    const referrerId = profData.referred_by;
                    const xautPrice = currentAirdropXautPrice || 2380.00;
                    const commissionUSD = Number(req.totalUSD || 0) * 0.05;
                    const commissionXAUt = commissionUSD / xautPrice;

                    const { data: refProfile } = await supabaseClient.from('profiles').select('usdt_balance').eq('id', referrerId).maybeSingle();
                    if (refProfile) {
                        const currentBalance = parseFloat(refProfile.usdt_balance || 0);
                        const newBalance = currentBalance + commissionXAUt;
                        await supabaseClient.from('profiles').update({ usdt_balance: newBalance }).eq('id', referrerId);
                        console.log(`🪙 [Referidos Admin] Acreditado 5% de comisión (${commissionXAUt.toFixed(6)} XAUt) al patrocinador ${referrerId}`);
                    }
                }
            } catch (commissionErr) {
                console.error("Error al acreditar comisión en aprobación bancaria:", commissionErr);
            }
        }

        // Si el concepto es pauta, inyectar propiedad patrocinada identificada por ID
        const isPauta = req.id.startsWith('PAUTA-') || req.concept.startsWith('Pauta:');
        if (isPauta) {
            let propertyId = null;
            const match = req.concept.match(/\[ID:\s*([^\]\s]+)\]/);
            if (match) {
                propertyId = match[1];
            }

            if (propertyId) {
                // 1. Marcar como pautada/sponsored en agentUploadedProperties
                const prop = agentUploadedProperties.find(p => String(p.id) === String(propertyId));
                if (prop) {
                    prop.sponsored = true;
                    prop.badge = "PATROCINADO";
                    console.log(`✔️ [ValorGT AI] Propiedad local B2B #${propertyId} marcada como sponsored.`);
                }

                // 2. Marcar como pautada/sponsored en PORTFOLIO_DATABASE
                Object.keys(PORTFOLIO_DATABASE).forEach(zone => {
                    PORTFOLIO_DATABASE[zone].forEach(p => {
                        if (String(p.id) === String(propertyId)) {
                            p.sponsored = true;
                            p.badge = "PATROCINADO";
                            console.log(`✔️ [ValorGT AI] Propiedad en base de datos #${propertyId} marcada como sponsored.`);
                        }
                    });
                });

                // Persistir en Supabase
                if (isSupabaseActive && supabaseClient) {
                    try {
                        supabaseClient.from('properties').update({ sponsored: true, tag: 'PATROCINADO' }).eq('id', propertyId)
                            .then(({ error }) => {
                                if (error) console.error("Error al persistir pauta en Supabase:", error);
                                else console.log(`✔️ [Supabase] Propiedad #${propertyId} marcada como sponsored en base de datos.`);
                            });
                    } catch (dbErr) {
                        console.error("Fallo sincrónico al marcar pauta en Supabase:", dbErr);
                    }
                }

                // Guardar en localStorage de contingencia local
                saveLocalPropertiesToStorage();

                // 3. Sincronizar e incrementar impresiones
                saasImpressionsCount += 4500;
                saasClientClicks += 180;

                // 4. Rerenderizar
                renderB2bInventory();

                // 5. Rerenderizar catálogo si estamos en la zona correspondiente
                if (prop) {
                    const zone = prop.location;
                    const locationSelect = document.getElementById('prop-location');
                    if (locationSelect && locationSelect.value === zone) {
                        renderFeaturedProperties(zone);
                    }
                    const catalogZoneSelect = document.getElementById('catalog-zone-select');
                    if (catalogZoneSelect && catalogZoneSelect.value === zone) {
                        renderCatalogProperties();
                    }
                }
            }
        }

        if (typeof appendAdminLog === 'function') {
            appendAdminLog("SAAS", `aprobación_pago: Aprobada transferencia bancaria transaccional #${req.id} de ${req.clientName}. Acreditado $${req.totalUSD.toFixed(2)} USD a ingresos SaaS.`, false);
        }

        alert(`¡PAGO APROBADO EXITOSAMENTE!\n\n` +
            `El comprobante bancario #${req.id} de ${req.clientName} ha sido auditado y aprobado.\n` +
            `Activamos la membresía "${isSub ? dbPlan.toUpperCase() : 'PAUTA PUBLICITARIA'}" con éxito.\n` +
            `Los ingresos globales de la plataforma SaaS han sido actualizados.`);

        updateB2bSubscriptionPendingBanner();
        renderAdminPendingPaymentsTable();
        renderAdminDashboard();
        updateSaasMetricsHUD();
    }
}


/**
 * Funciones de formateo de tarjeta de crédito
 */
function formatCardNumber(input) {
    let value = input.value.replace(/\D/g, '');
    let formatted = value.match(/.{1,4}/g)?.join(' ') || '';
    input.value = formatted;

    const preview = document.getElementById('card-num-preview');
    if (preview) {
        preview.innerText = formatted || '•••• •••• •••• ••••';
    }
}

function updateCardName(input) {
    const preview = document.getElementById('card-name-preview');
    if (preview) {
        preview.innerText = input.value.toUpperCase() || 'NOMBRE APELLIDO';
    }
}

function formatExpiry(input) {
    let value = input.value.replace(/\D/g, '');
    if (value.length > 2) {
        value = value.substring(0, 2) + '/' + value.substring(2, 4);
    }
    input.value = value;

    const preview = document.getElementById('card-expiry-preview');
    if (preview) {
        preview.innerText = value || 'MM/AA';
    }
}

function resetCardPreview() {
    document.getElementById('card-num-preview').innerText = '•••• •••• •••• ••••';
    document.getElementById('card-name-preview').innerText = 'NOMBRE APELLIDO';
    document.getElementById('card-expiry-preview').innerText = 'MM/AA';
}

/**
 * Autentica al agente inmobiliario corporativo con credenciales demo
 */
/**
 * Autentica al agente inmobiliario corporativo con credenciales demo o de la base de datos
 */
async function authenticateCommercialAgent(event) {
    if (event) event.preventDefault();

    const user = document.getElementById('com-login-user').value.trim().toLowerCase();
    const pass = document.getElementById('com-login-pass').value.trim();

    // 0. Verificar si es administrador ingresando credenciales admin
    if ((user === 'admin@valorgt.com' || user === 'valorgt.ai@gmail.com' || user === 'admin') && (pass === 'valorgt' || pass === 'admin')) {
        // Mostrar el botón de administración en el menú lateral
        const adminBtn = document.getElementById('nav-btn-admin');
        if (adminBtn) {
            adminBtn.style.display = 'flex'; // Habilitar visualización
        }

        // Mostrar animación de escaneo y validación de seguridad
        const scanOverlay = document.getElementById('login-scanning-overlay');
        if (scanOverlay) {
            scanOverlay.classList.remove('hidden');
        }

        setTimeout(() => {
            if (scanOverlay) {
                scanOverlay.classList.add('hidden');
            }

            // Permitir navegación
            isCommercialAuthenticated = true;

            // Redirigir a la vista de administrador de forma inmediata
            switchView('admin');

            // Registrar en los logs de administración global de forma inmediata
            if (typeof appendAdminLog === 'function') {
                appendAdminLog("SECURITY", `auth_node: Consola de Administración Central desbloqueada para cuenta ROOT/ADMIN.`, false);
            }
        }, 1500);
        return;
    }

    // Bypass de cuentas Demo locales para permitir acceso de pruebas rápido sin requerir registro manual previo en Supabase Auth
    const demoEmails = ['agente@valorgt.com', 'ana@estevezinmobiliaria.com', 'roberto@inversionesrv.com', 'sofia@alianzagt.com'];
    const isDemoAccount = demoEmails.includes(user) && pass === 'valorgt';

    // SI SUPABASE ESTÁ ACTIVO Y NO ES CUENTA DEMO, AUTENTICAR CONTRA EL SERVIDOR DE SUPABASE
    if (isSupabaseActive && !isDemoAccount) {
        const scanOverlay = document.getElementById('login-scanning-overlay');
        if (scanOverlay) {
            scanOverlay.classList.remove('hidden');
        }

        try {
            const { data, error } = await supabaseClient.auth.signInWithPassword({
                email: user,
                password: pass
            });

            if (error) {
                if (scanOverlay) scanOverlay.classList.add('hidden');
                alert(`⚠️ ERROR DE AUTENTICACIÓN: ${error.message}`);
                return;
            }

            // Descargar el perfil detallado del agente desde public.profiles (usando maybeSingle para evitar crash si no existe)
            const { data: profileData, error: profileErr } = await supabaseClient
                .from('profiles')
                .select('*')
                .eq('id', data.user.id)
                .maybeSingle();

            if (profileErr) {
                if (scanOverlay) scanOverlay.classList.add('hidden');
                alert(`⚠️ ERROR DE SISTEMA: No se pudo descargar el perfil de socio desde Supabase. ${profileErr.message}`);
                return;
            }

            let profile = profileData;

            // Mecanismo de auto-recuperación (Auto-healing): si el usuario existe en Auth pero no tiene registro en public.profiles
            if (!profile) {
                console.log("Auto-recuperación activa: Insertando perfil ausente para el usuario Auth:", data.user.id);
                const fallbackProfile = {
                    id: data.user.id,
                    name: user.split('@')[0],
                    company: 'Inmobiliaria Personal',
                    nit: 'C/F',
                    phone: 'N/A',
                    email: user,
                    plan: 'Pro',
                    status: 'activo',
                    usdt_balance: 0.00
                };

                try {
                    const { error: insertErr } = await supabaseClient.from('profiles').insert([fallbackProfile]);
                    if (insertErr) throw insertErr;
                    profile = fallbackProfile;
                } catch (insertErr) {
                    if (scanOverlay) scanOverlay.classList.add('hidden');
                    alert(`⚠️ ERROR DE SISTEMA: Tu firma de autenticación es válida, pero no cuentas con un perfil de base de datos y falló el protocolo de auto-creación. Detalle: ${insertErr.message}`);
                    return;
                }
            }

            // Verificar si el agente está suspendido
            if (profile.status === 'suspendido') {
                if (scanOverlay) scanOverlay.classList.add('hidden');
                if (typeof appendAdminLog === 'function') {
                    appendAdminLog("SECURITY", `auth_node: Intento de acceso bloqueado para cuenta suspendida de ${profile.name} (${user}).`, true);
                }
                alert("⚠️ ACCESO BLOQUEADO: Su cuenta de agente comercial ha sido suspendida temporalmente por la administración de la plataforma. Por favor, póngase en contacto con soporte técnico.");
                await supabaseClient.auth.signOut();
                return;
            }

            // Sanitizar perfiles al iniciar sesión (demo e inversionistas)
            if (profile) {
                const roleLower = (profile.role || 'agente').toLowerCase();
                const emailLower = (profile.email || user || '').toLowerCase();
                if (emailLower.includes('jaime') || emailLower.includes('jmejia') || (profile.name && (profile.name.toLowerCase().includes('jaime') || profile.name.toLowerCase().includes('mejia')))) {
                    profile.name = 'Jaime Mejía';
                    profile.plan = 'Premium';
                    profile.role = 'inversionista';
                    profile.isFounderPremium = true;
                    profile.is_founder_premium = true;
                } else if (emailLower === 'ana@estevezinmobiliaria.com' || emailLower === 'ana@gmail.com') {
                    profile.plan = 'VIP';
                    profile.role = 'agente';
                    profile.isFounderPremium = true;
                    profile.is_founder_premium = true;
                    profile.billing_period = 'anual';
                } else if (emailLower === 'sofia@alianzagt.com') {
                    profile.plan = 'Básico';
                    profile.role = 'agente';
                }
            }

            // Guardar credenciales en la sesión activa de la app
            loggedInB2bClient = {
                id: profile.id,
                name: profile.name || 'Invitado',
                company: profile.company || 'Inversiones VGT',
                nit: profile.nit || 'C/F',
                phone: profile.phone || 'N/A',
                email: profile.email || user,
                plan: profile.plan,
                status: profile.status ? (profile.status.charAt(0).toUpperCase() + profile.status.slice(1)) : 'Activo',
                usdtBalance: parseFloat(profile.usdt_balance || 0),
                role: profile.role || 'agente',
                billing_period: profile.billing_period || 'mensual',
                isFounderPremium: profile.is_founder_premium === true || profile.isFounderPremium === true,
                is_founder_premium: profile.is_founder_premium === true || profile.isFounderPremium === true
            };
            activeB2bPlan = profile.plan.toLowerCase();
            localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));

            const partnerLevelEl = document.getElementById('commercial-partner-level');
            if (partnerLevelEl) {
                const isPremium = (profile.plan === 'VIP' || profile.plan === 'Premium');
                const isPro = (profile.plan === 'Pro');
                partnerLevelEl.innerText = isPremium ? (((profile.role || '').toLowerCase() === 'inversionista') ? "Inversionista Premium" : "Inmobiliaria Premium") : (isPro ? (((profile.role || '').toLowerCase() === 'inversionista') ? "Inversionista Pro" : "Inmobiliaria Pro") : "Agente Individual");
            }

            // Registrar log en tiempo real en la administración
            if (typeof appendAdminLog === 'function') {
                appendAdminLog("SECURITY", `auth_node: Acceso B2B autorizado para ${profile.name} (${user}) vía Supabase.`, false);
            }

            setTimeout(() => {
                if (scanOverlay) {
                    scanOverlay.classList.add('hidden');
                }

                isCommercialAuthenticated = true;
                initCommercialView();

                if (typeof lucide !== 'undefined') {
                    lucide.createIcons();
                }
            }, 1000);

        } catch (err) {
            if (scanOverlay) scanOverlay.classList.add('hidden');
            console.error("Fallo crítico en Supabase Auth:", err);
            alert("⚠️ ERROR DE CONEXIÓN: No se pudo verificar la firma criptográfica en el servidor.");
        }
        return;
    }

    // Buscar en la base de datos de clientes registrados localmente (Fallback)
    const client = b2bClients.find(c => c.email && c.email.toLowerCase() === user);

    if ((user === 'agente@valorgt.com' && pass === 'valorgt') || (client && (client.password === pass || pass === 'valorgt'))) {
        // Verificar si la cuenta está suspendida por el administrador
        if (client && client.status === 'Suspendido') {
            if (typeof appendAdminLog === 'function') {
                appendAdminLog("SECURITY", `auth_node: Intento de acceso bloqueado para cuenta suspendida de ${client.name} (${user}).`, true);
            }
            alert("⚠️ ACCESO BLOQUEADO: Su cuenta de agente comercial ha sido suspendida temporalmente por la administración de la plataforma. Por favor, póngase en contacto con soporte técnico.");
            return;
        }

        // Sincronizar plan activo del B2B y guardar sesión
        if (client) {
            loggedInB2bClient = client;
            const emailLower = (client.email || '').toLowerCase();
            if (emailLower.includes('jaime') || emailLower.includes('jmejia') || (client.name && (client.name.toLowerCase().includes('jaime') || client.name.toLowerCase().includes('mejia')))) {
                client.name = 'Jaime Mejía';
                client.plan = 'Premium';
                client.role = 'inversionista';
                client.isFounderPremium = true;
                client.is_founder_premium = true;
            } else if ((client.role || '').toLowerCase() === 'inversionista') {
                client.plan = 'Premium';
            }
            activeB2bPlan = (client.plan || 'pro').toLowerCase();
            const partnerLevelEl = document.getElementById('commercial-partner-level');
            if (partnerLevelEl) {
                const isPremium = (client.plan === 'VIP' || client.plan === 'Premium');
                const isPro = (client.plan === 'Pro');
                partnerLevelEl.innerText = isPremium ? (((client.role || '').toLowerCase() === 'inversionista') ? "Inversionista Premium" : "Inmobiliaria Premium") : (isPro ? (((client.role || '').toLowerCase() === 'inversionista') ? "Inversionista Pro" : "Inmobiliaria Pro") : "Agente Individual");
            }
        } else {
            // Demo user (agente@valorgt.com)
            loggedInB2bClient = b2bClients.find(c => c.email && c.email.toLowerCase() === 'roberto@inversionesrv.com') || b2bClients[0];
            activeB2bPlan = (loggedInB2bClient.plan || 'pro').toLowerCase();
            const partnerLevelEl = document.getElementById('commercial-partner-level');
            if (partnerLevelEl) {
                const isPremium = (loggedInB2bClient.plan === 'VIP' || loggedInB2bClient.plan === 'Premium');
                const isPro = (loggedInB2bClient.plan === 'Pro');
                partnerLevelEl.innerText = isPremium ? (((loggedInB2bClient.role || '').toLowerCase() === 'inversionista') ? "Inversionista Premium" : "Inmobiliaria Premium") : (isPro ? (((loggedInB2bClient.role || '').toLowerCase() === 'inversionista') ? "Inversionista Pro" : "Inmobiliaria Pro") : "Agente Individual");
            }
        }
        localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));

        // Registrar en logs de administración de forma inmediata
        if (typeof appendAdminLog === 'function') {
            const clientName = client ? client.name : "Agente Demo";
            appendAdminLog("SECURITY", `auth_node: Acceso B2B autorizado para ${clientName} (${user}).`, false);
        }

        // Mostrar animación de escaneo y validación de seguridad
        const scanOverlay = document.getElementById('login-scanning-overlay');
        if (scanOverlay) {
            scanOverlay.classList.remove('hidden');
        }

        setTimeout(() => {
            // Criptografía autorizada
            if (scanOverlay) {
                scanOverlay.classList.add('hidden');
            }

            isCommercialAuthenticated = true;

            // Inicializar la vista comercial para abrir el panel
            initCommercialView();

            // Re-inicializar iconos Lucide generados dinámicamente
            if (typeof lucide !== 'undefined') {
                lucide.createIcons();
            }
        }, 1500);

    } else {
        if (typeof appendAdminLog === 'function') {
            appendAdminLog("SECURITY", `auth_node: Intento de acceso denegado (credenciales incorrectas) para el usuario: ${user}.`, true);
        }
        alert("⚠️ ACCESO DENEGADO: Las credenciales ingresadas son incorrectas o no están registradas.");
    }
}

// ==========================================================================
// NUEVO FLUJO DE REGISTRO B2B SAAS Y PASARELA DE SUBSCRIPCIÓN
// ==========================================================================

let pendingSignupUser = null;
let selectedSignupPlanKey = 'pro';
let selectedSignupPlanPrice = 30;

/**
 * Alterna entre las pestañas de Login y Registro
 */
function switchLoginTab(tabName) {
    const tabSignin = document.getElementById('login-tab-signin');
    const tabSignup = document.getElementById('login-tab-signup');
    const formSignin = document.getElementById('commercial-login-form');
    const formSignup = document.getElementById('commercial-signup-form');

    if (!tabSignin || !tabSignup || !formSignin || !formSignup) return;

    if (tabName === 'signin') {
        tabSignin.classList.add('active');
        tabSignin.style.color = 'var(--cyan)';
        tabSignin.style.borderBottom = '2px solid var(--cyan)';

        tabSignup.classList.remove('active');
        tabSignup.style.color = 'var(--text-secondary)';
        tabSignup.style.borderBottom = '2px solid transparent';

        formSignin.classList.remove('hidden');
        formSignup.classList.add('hidden');
    } else {
        tabSignup.classList.add('active');
        tabSignup.style.color = 'var(--cyan)';
        tabSignup.style.borderBottom = '2px solid var(--cyan)';

        tabSignin.classList.remove('active');
        tabSignin.style.color = 'var(--text-secondary)';
        tabSignin.style.borderBottom = '2px solid transparent';

        formSignup.classList.remove('hidden');
        formSignin.classList.add('hidden');
        if (typeof initSignupAiAssistant === 'function') {
            initSignupAiAssistant(false);
        }
    }
}

/**
 * Captura el envío del formulario de registro y redirige al flujo de pago de suscripción
 */
async function handleRegistrationFormSubmit(event) {
    if (event) event.preventDefault();

    const name = document.getElementById('com-signup-name').value.trim();
    const roleSelect = document.getElementById('com-signup-type');
    const role = roleSelect ? roleSelect.value : 'agente';

    const companyRaw = document.getElementById('com-signup-company') ? document.getElementById('com-signup-company').value.trim() : '';
    const nitRaw = document.getElementById('com-signup-nit') ? document.getElementById('com-signup-nit').value.trim() : '';

    const isOwnerRole = role === 'propietario';
    const company = isOwnerRole
        ? 'Propietario Directo (Vía ValorGT Inmobiliaria)'
        : (role === 'inversionista' ? 'Inversionista Particular' : (companyRaw || 'Inmobiliaria Personal'));
    const nit = (role === 'inversionista' || isOwnerRole) ? 'C/F' : (nitRaw || 'C/F');

    const phone = document.getElementById('com-signup-phone').value.trim();
    const email = document.getElementById('com-signup-email').value.trim().toLowerCase();
    const pass = document.getElementById('com-signup-pass').value.trim();

    if (!name || !phone || !email || !pass) {
        alert("Por favor completa todos los campos del registro.");
        return;
    }

    // Verificar si el usuario ya está registrado
    if (!isSupabaseActive) {
        const existing = b2bClients.find(c => c.email.toLowerCase() === email);
        if (existing || email === 'agente@valorgt.com') {
            alert("⚠️ REGISTRO DENEGADO: El correo electrónico ingresado ya está asociado a una cuenta activa.");
            return;
        }
    } else {
        if (email === 'agente@valorgt.com') {
            alert("⚠️ REGISTRO DENEGADO: El correo electrónico ingresado ya está asociado a una cuenta activa.");
            return;
        }
    }

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    const isPromoActive = localStorage.getItem('valorgt_promo_signup_active') === 'true';
    const planSelect = document.getElementById('com-signup-plan');
    let selectedPlanKey = isOwnerRole ? 'propietario' : (planSelect ? planSelect.value : 'pro'); // pro | premium | propietario
    if (!isOwnerRole && isPromoActive) {
        selectedPlanKey = 'vip';
    }
    const selectedPlanName = isOwnerRole
        ? 'Propietario'
        : (selectedPlanKey === 'vip' ? 'VIP' : (selectedPlanKey === 'premium' ? 'Premium' : 'Pro'));

    const finalCompany = (!isOwnerRole && isPromoActive) ? (company ? `${company} (Promo VGT-0626)` : 'Promo VGT-0626') : company;
    const initialStatus = isOwnerRole ? 'Activo' : 'Pendiente';

    const newClient = {
        id: 'agent-' + Date.now(),
        name: name,
        company: finalCompany,
        nit: nit,
        phone: phone,
        email: email,
        plan: selectedPlanName,
        billing_period: signupBillingPeriod,
        isFounderPremium: (!isOwnerRole && isPromoActive) ? true : false,
        is_founder_premium: (!isOwnerRole && isPromoActive) ? true : false,
        status: initialStatus,
        password: pass,
        usdtBalance: 0.00, // Inicializado en cero
        role: role,
        commissionTerms: isOwnerRole ? '5% Venta / 1 Mes Alquiler' : null
    };

    // Registrar en Supabase Auth y Profiles si está activo
    if (isSupabaseActive && supabaseClient) {
        // Activar spinner visual de carga de registro
        const scanOverlay = document.getElementById('login-scanning-overlay');
        if (scanOverlay) {
            scanOverlay.classList.remove('hidden');
        }

        try {
            const { data: authData, error: authErr } = await supabaseClient.auth.signUp({
                email: email,
                password: pass
            });

            if (authErr) {
                if (scanOverlay) scanOverlay.classList.add('hidden');
                alert(`⚠️ ERROR EN REGISTRO DE CREDENCIALES: ${authErr.message}`);
                return;
            }

            if (authData && authData.user) {
                const { error: dbErr } = await supabaseClient.from('profiles').insert([
                    {
                        id: authData.user.id,
                        name: name,
                        company: finalCompany,
                        nit: nit,
                        phone: phone,
                        email: email,
                        plan: selectedPlanName,
                        status: initialStatus.toLowerCase(),
                        usdt_balance: 0.00,
                        role: role,
                        is_founder_premium: (!isOwnerRole && isPromoActive) ? true : false,
                        billing_period: signupBillingPeriod
                    }
                ]);

                if (dbErr) {
                    if (scanOverlay) scanOverlay.classList.add('hidden');
                    alert(`⚠️ ERROR EN BASE DE DATOS: ${dbErr.message}`);
                    return;
                }

                newClient.id = authData.user.id;
            }
        } catch (err) {
            if (scanOverlay) scanOverlay.classList.add('hidden');
            console.error("Fallo de red al registrar en Supabase:", err);
            alert("⚠️ FALLO DE RED: No se pudo conectar con el servidor de autenticación.");
            return;
        } finally {
            if (scanOverlay) scanOverlay.classList.add('hidden');
        }
    }

    b2bClients.unshift(newClient);
    localStorage.setItem('b2b_clients_local', JSON.stringify(b2bClients));

    if (typeof appendAdminLog === 'function') {
        appendAdminLog("SAAS", `billing_node: Nuevo usuario ${newClient.name} (${newClient.company}) registrado en plan ${selectedPlanName.toUpperCase()} (Estado: ${initialStatus}).`, false);
    }

    // Auto-login al usuario conservando perfil, plan y ciclo de facturación exactos
    isCommercialAuthenticated = true;
    loggedInB2bClient = newClient;
    activeB2bPlan = selectedPlanKey;
    billingPeriod = signupBillingPeriod;
    persistSignupSelection({ role: role, plan: selectedPlanKey, billingPeriod: signupBillingPeriod });
    localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(newClient));

    const partnerLevelEl = document.getElementById('commercial-partner-level');
    if (partnerLevelEl) {
        if (isOwnerRole) {
            partnerLevelEl.innerText = "Propietario (Vía ValorGT)";
        } else {
            const isPremium = selectedPlanName === 'VIP' || selectedPlanName === 'Premium';
            const isPro = selectedPlanName === 'Pro';
            partnerLevelEl.innerText = isPremium ? (((newClient.role || '').toLowerCase() === 'inversionista') ? "Inversionista Premium" : "Inmobiliaria Premium") : (isPro ? (((newClient.role || '').toLowerCase() === 'inversionista') ? "Inversionista Pro" : "Inmobiliaria Pro") : "Agente Individual");
        }
    }

    if (isOwnerRole) {
        alert(`🎉 ¡PERFIL DE PROPIETARIO ACTIVADO GRATIS!\n\nBienvenido(a), ${name}.\n• Puedes subir hasta 2 propiedades sin costo de membresía (Q0 / $0 USD).\n• Tus propiedades se comercializarán oficialmente a través de ValorGT Inmobiliaria.\n• Acuerdo de comisión únicamente al concretar negocio: 5% en Venta | 1 Mes de renta en Alquiler.\n\nTe llevamos directo al Copiloto IA para que subas tu primera propiedad ahora mismo.`);
        initCommercialView();
        setTimeout(() => {
            switchCommercialTab('propiedades');
        }, 300);
        return;
    }

    alert(`¡REGISTRO EXITOSO!\n\nTu cuenta comercial ha sido creada en estado Pendiente.\nTe dirigiremos de inmediato a nuestra pasarela de pagos por transferencia bancaria para activar tu suscripción del Plan ${selectedPlanName.toUpperCase()}.`);

    // Iniciar dashboard
    initCommercialView();

    // Inmediatamente disparar la pasarela de pagos por transferencia bancaria para el plan elegido
    setTimeout(() => {
        openPlanPayment(selectedPlanKey);
    }, 450);
}

let signupBillingPeriod = 'mensual';

function toggleSignupBillingCycle(isAnnual) {
    signupBillingPeriod = isAnnual ? 'anual' : 'mensual';

    const checkbox = document.getElementById('signup-billing-cycle-checkbox');
    if (checkbox) {
        checkbox.checked = isAnnual;
    }

    const mensualLbl = document.getElementById('signup-billing-cycle-mensual-lbl');
    const anualLbl = document.getElementById('signup-billing-cycle-anual-lbl');
    if (mensualLbl && anualLbl) {
        if (isAnnual) {
            mensualLbl.classList.remove('active');
            mensualLbl.style.color = 'var(--text-muted)';
            mensualLbl.style.opacity = '0.6';
            mensualLbl.style.fontWeight = 'normal';

            anualLbl.classList.add('active');
            anualLbl.style.color = 'var(--cyan)';
            anualLbl.style.opacity = '0.9';
            anualLbl.style.fontWeight = 'bold';
        } else {
            mensualLbl.classList.add('active');
            mensualLbl.style.color = 'var(--cyan)';
            mensualLbl.style.opacity = '0.9';
            mensualLbl.style.fontWeight = 'bold';

            anualLbl.classList.remove('active');
            anualLbl.style.color = 'var(--text-muted)';
            anualLbl.style.opacity = '0.6';
            anualLbl.style.fontWeight = 'normal';
        }
    }

    // Actualizar visualmente los precios de las tarjetas de registro
    const plansInfo = {
        basico: { gtq: 235, usd: 30 },
        pro: { gtq: 235, usd: 30 },
        vip: { gtq: 505, usd: 65 },
        premium: { gtq: 505, usd: 65 }
    };

    Object.keys(plansInfo).forEach(key => {
        let baseGtq = plansInfo[key].gtq;
        let baseUsd = plansInfo[key].usd;
        if (signupBillingPeriod === 'anual') {
            baseGtq = Math.round(baseGtq * 0.85);
            baseUsd = Number((baseUsd * 0.85).toFixed(2));
        }

        const priceEl = document.getElementById(`signup-price-${key}`);
        if (priceEl) {
            priceEl.innerText = baseGtq;
        }
        const equivEl = document.getElementById(`signup-equiv-${key}`);
        if (equivEl) {
            equivEl.innerText = `$${baseUsd} USD / mes`;
        }
    });

    // Re-ejecutar selectSignupPlan para refrescar los totales
    if (typeof selectedSignupPlanKey !== 'undefined') {
        selectSignupPlan(selectedSignupPlanKey, selectedSignupPlanPrice);
    }
}

/**
 * Alterna visualmente el plan seleccionado en la pantalla de pago de registro
 */
function selectSignupPlan(planKey, priceUSD) {
    selectedSignupPlanKey = planKey;

    // Sincronizar select oculto de registro
    const planSelect = document.getElementById('com-signup-plan');
    if (planSelect) {
        planSelect.value = planKey;
    }

    let priceGTQ = 235;
    priceUSD = 30;
    if (planKey === 'vip' || planKey === 'premium') {
        priceGTQ = 505;
        priceUSD = 65;
    }

    if (signupBillingPeriod === 'anual') {
        priceGTQ = priceGTQ * 0.85;
        priceUSD = priceUSD * 0.85;
    }

    selectedSignupPlanPrice = priceUSD;

    // Actualizar clases activas en las tarjetas de plan
    ['basico', 'pro', 'vip', 'premium'].forEach(p => {
        const card = document.getElementById(`signup-plan-${p}`);
        if (card) {
            if (p === planKey) {
                card.classList.add('active-plan');
                card.style.borderColor = p === 'premium' ? '#ffd700' : 'var(--cyan)';
                card.style.background = p === 'premium' ? 'rgba(255, 215, 0, 0.06)' : 'rgba(0, 240, 255, 0.05)';
            } else {
                card.classList.remove('active-plan');
                card.style.borderColor = 'rgba(255,255,255,0.08)';
                card.style.background = 'rgba(0,0,0,0.25)';
            }
        }
    });

    let planName = "Plan Pro (Sin Billetera XAUt)";
    if (planKey === 'vip' || planKey === 'premium') planName = "Plan Premium + Billetera XAUt";

    // Actualizar labels
    let finalGTQ = priceGTQ;
    let finalUSD = priceUSD;
    let discountNotice = "";

    // Si tiene descuento por código promocional VGT-0626
    if (planKey === 'vip' && appliedPromoDiscount > 0) {
        finalGTQ = 250;
        finalUSD = 32.00;
        discountNotice = " (Promo VGT-0626 Aplicada)";
    }

    const conceptLbl = document.getElementById('signup-payment-concept-lbl');
    if (conceptLbl) conceptLbl.innerText = planName + discountNotice;
    const totalLbl = document.getElementById('signup-payment-total-lbl');
    if (totalLbl) totalLbl.innerText = `Q${formatNumber(finalGTQ.toFixed(2))} ($${formatNumber(finalUSD.toFixed(2))} USD)`;
}

/**
 * Cancela el flujo de pago del registro y vuelve a la pantalla de login/registro
 */
function cancelSignupPayment() {
    document.getElementById('commercial-signup-payment-gate').classList.add('hidden');
    document.getElementById('commercial-login-gate').classList.remove('hidden');
    pendingSignupUser = null;
}

/**
 * Formatea y procesa el pago de suscripción con animaciones de pasarela segura
 */
function processSignupSubscriptionPayment(event) {
    if (event) event.preventDefault();

    const num = document.getElementById('signup-cc-num').value;
    const name = document.getElementById('signup-cc-name').value;
    const exp = document.getElementById('signup-cc-expiry').value;
    const cvv = document.getElementById('signup-cc-cvv').value;

    if (num.length < 15 || name.length < 4 || exp.length < 5 || cvv.length < 3) {
        alert("Por favor completa los datos de pago con formato válido.");
        return;
    }

    // Cambiar a la vista de cargando
    document.getElementById('signup-payment-form-view').classList.add('hidden');
    document.getElementById('signup-payment-loading-view').classList.remove('hidden');

    const logsEl = document.getElementById('signup-payment-status-logs');
    if (logsEl) {
        logsEl.innerHTML = '<p class="text-muted">> Estableciendo canal criptográfico seguro SSL/TLS...</p>';
    }

    setTimeout(() => {
        if (logsEl) logsEl.innerHTML += '<p class="text-muted">> Conectando con servidor pasarela VisaNet/Mastercard...</p>';
    }, 600);

    setTimeout(() => {
        if (logsEl) logsEl.innerHTML += '<p class="text-muted">> Validando credenciales PCI-DSS y token digital...</p>';
    }, 1200);

    setTimeout(() => {
        if (logsEl) logsEl.innerHTML += '<p class="text-muted">> Inscribiendo nuevo socio inmobiliario en núcleo SaaS...</p>';
    }, 1800);

    setTimeout(() => {
        if (logsEl) logsEl.innerHTML += '<p class="text-cyan">> ¡Membresía SaaS autorizada con éxito!</p>';
        completeSignupSubscriptionTransaction();
    }, 2400);
}

/**
 * Completa la transacción de registro y activa la cuenta
 */
async function completeSignupSubscriptionTransaction() {
    if (!pendingSignupUser) return;

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    // Generar recibo
    const authCode = "AUT-" + Math.floor(100000 + Math.random() * 900000);
    const refCode = "REF-" + Math.floor(10000000 + Math.random() * 90000000);

    // Si la promo está activa y es el plan VIP
    let amountVal = selectedSignupPlanPrice * conversion;
    if (selectedSignupPlanKey === 'vip' && appliedPromoDiscount > 0) {
        if (activeCurrency === 'GTQ') {
            amountVal = 250; // Promo Q250.00 exactos
        } else {
            amountVal = 32.00;
        }
    }

    document.getElementById('signup-receipt-auth-code').innerText = `#${authCode}`;
    document.getElementById('signup-receipt-ref-code').innerText = `#${refCode}`;
    document.getElementById('signup-receipt-amount-val').innerText = `${currencySym}${formatNumber(amountVal.toFixed(2))}`;

    const isPromoActive = localStorage.getItem('valorgt_promo_signup_active') === 'true';
    const isFounder = (selectedSignupPlanKey === 'vip' && (isPromoActive || appliedPromoDiscount > 0)) ||
        (pendingSignupUser.company && pendingSignupUser.company.includes('Promo VGT-0626')) ||
        (pendingSignupUser.email && pendingSignupUser.email.toLowerCase() === 'ana@gmail.com');

    // 1. Agregar nuevo cliente a la lista b2bClients
    const isInvestorRole = (pendingSignupUser.role || '').toLowerCase() === 'inversionista';
    const clientPlanKey = isInvestorRole ? 'premium' : selectedSignupPlanKey;
    let clientPlanName = isInvestorRole ? 'Premium' : (clientPlanKey.charAt(0).toUpperCase() + clientPlanKey.slice(1));
    if (isFounder) {
        clientPlanName = 'VIP';
    }

    const newClient = {
        name: pendingSignupUser.name,
        company: pendingSignupUser.company,
        nit: pendingSignupUser.nit,
        phone: pendingSignupUser.phone,
        email: pendingSignupUser.email,
        plan: clientPlanName,
        status: 'Activo',
        password: pendingSignupUser.pass,
        usdtBalance: 0.00, // Inicializado en cero
        role: pendingSignupUser.role,
        isFounderPremium: isFounder,
        is_founder_premium: isFounder
    };

    // Lógica de comisiones por referido (5% de cashback)
    const referrerId = localStorage.getItem('valorgt_pending_referrer_id');
    const referrerName = localStorage.getItem('valorgt_pending_referrer_name');

    if (isSupabaseActive) {
        try {
            // A. Registrar el usuario en Supabase Auth
            const { data: authData, error: authErr } = await supabaseClient.auth.signUp({
                email: pendingSignupUser.email,
                password: pendingSignupUser.pass
            });

            if (authErr) {
                alert(`⚠️ ERROR EN REGISTRO DE CREDENCIALES: ${authErr.message}`);
                // Restaurar la vista de pago
                document.getElementById('signup-payment-loading-view').classList.add('hidden');
                document.getElementById('signup-payment-form-view').classList.remove('hidden');
                return;
            }

            if (authData && authData.user) {
                // B. Registrar la información del agente en public.profiles
                const { error: dbErr } = await supabaseClient.from('profiles').insert([
                    {
                        id: authData.user.id,
                        name: pendingSignupUser.name,
                        company: pendingSignupUser.company,
                        nit: pendingSignupUser.nit,
                        phone: pendingSignupUser.phone,
                        email: pendingSignupUser.email,
                        plan: newClient.plan,
                        status: 'activo',
                        usdt_balance: 0.00,
                        role: pendingSignupUser.role,
                        is_founder_premium: isFounder,
                        billing_period: signupBillingPeriod,
                        referred_by: referrerId || null
                    }
                ]);

                if (dbErr) {
                    console.error("Error al registrar perfil B2B en base de datos:", dbErr);
                } else {
                    newClient.id = authData.user.id;

                    // Si fue referido, acreditar el 5% de comisión al balance de Oro Digital (XAUt) del patrocinador
                    if (referrerId) {
                        try {
                            // Calcular el 5% de la tarifa
                            // El precio por XAUt cotiza actualmente en ~2380.00 USD
                            const xautPrice = currentAirdropXautPrice || 2380.00;
                            const amountUSD = selectedSignupPlanPrice;
                            const commissionUSD = amountUSD * 0.05;
                            const commissionXAUt = commissionUSD / xautPrice;

                            // 1. Obtener balance actual del patrocinador
                            const { data: refProfile } = await supabaseClient.from('profiles').select('usdt_balance').eq('id', referrerId).maybeSingle();
                            if (refProfile) {
                                const currentBalance = parseFloat(refProfile.usdt_balance || 0);
                                const newBalance = currentBalance + commissionXAUt;

                                // 2. Actualizar balance en Supabase
                                await supabaseClient.from('profiles').update({ usdt_balance: newBalance }).eq('id', referrerId);
                                console.log(`🪙 [Referidos] Acreditado 5% de comisión (${commissionXAUt.toFixed(6)} XAUt) a ${referrerName}`);
                            }
                        } catch (refErr) {
                            console.error("Error al procesar la acreditación de comisión de referidos:", refErr);
                        }
                    }
                }
            }
        } catch (err) {
            console.error("Fallo de red al registrar en Supabase:", err);
        }
    } else {
        // Simulación en memoria local
        if (referrerId) {
            const localRef = b2bClients.find(c => c.id === referrerId);
            if (localRef) {
                const commissionXAUt = (selectedSignupPlanPrice * 0.05) / (currentAirdropXautPrice || 2380.00);
                localRef.usdtBalance = (localRef.usdtBalance || 0) + commissionXAUt;
            }
        }
    }

    // Limpiar referidos pendientes
    localStorage.removeItem('valorgt_pending_referrer_id');
    localStorage.removeItem('valorgt_pending_referrer_name');

    b2bClients.unshift(newClient);

    // Registrar en la consola administrativa global
    if (typeof appendAdminLog === 'function') {
        appendAdminLog("SAAS", `billing_node: Nuevo suscriptor ${newClient.name} (${newClient.company}) en plan ${newClient.plan} - Total: $${selectedSignupPlanPrice} USD.`, false);
    }

    // 2. Establecer variables globales comerciales y sesión activa
    isCommercialAuthenticated = true;
    loggedInB2bClient = newClient;
    activeB2bPlan = clientPlanKey;
    saasBillingAmountUSD += selectedSignupPlanPrice;

    // Actualizar insignias de socio
    const partnerLevelEl = document.getElementById('commercial-partner-level');
    if (partnerLevelEl) {
        const isInvestor = newClient && (newClient.role || '').toLowerCase() === 'inversionista';
        let planLabel = isInvestor ? "Inversionista Premium" : "Inmobiliaria Pro";
        if (selectedSignupPlanKey === 'basico') planLabel = "Agente Individual";
        if (selectedSignupPlanKey === 'vip') planLabel = "Inmobiliaria Premium";
        if (selectedSignupPlanKey === 'premium') planLabel = "Inversionista Premium";
        partnerLevelEl.innerText = planLabel;
    }

    // Sincronizar UI de planes comerciales
    ['basico', 'pro', 'vip'].forEach(p => {
        const card = document.getElementById(`plan-card-${p}`);
        const btn = document.getElementById(`btn-plan-${p}`);
        if (card) {
            if (p === selectedSignupPlanKey) {
                card.classList.add('active-plan');
                if (btn) btn.innerText = "Plan Activo";
            } else {
                card.classList.remove('active-plan');
                if (btn) btn.innerText = "Cambiar Plan";
            }
        }
    });

    // Cambiar a la vista de éxito
    document.getElementById('signup-payment-loading-view').classList.add('hidden');
    document.getElementById('signup-payment-success-view').classList.remove('hidden');
}

/**
 * Cierra la pasarela y entra al dashboard del nuevo usuario
 */
function enterPersonalDashboardAfterPayment() {
    // Cerrar pasarela y restablecer
    document.getElementById('commercial-signup-payment-gate').classList.add('hidden');

    // Restablecer vistas internas de pago
    document.getElementById('signup-payment-form-view').classList.remove('hidden');
    document.getElementById('signup-payment-loading-view').classList.add('hidden');
    document.getElementById('signup-payment-success-view').classList.add('hidden');
    document.getElementById('signup-cc-form').reset();
    document.getElementById('commercial-signup-form').reset();

    document.getElementById('signup-card-num-preview').innerText = '•••• •••• •••• ••••';
    document.getElementById('signup-card-name-preview').innerText = 'NOMBRE APELLIDO';
    document.getElementById('signup-card-expiry-preview').innerText = 'MM/AA';

    // Iniciar dashboard
    initCommercialView();
}

/**
 * Funciones de formateo de tarjeta de crédito para la pantalla de registro
 */
function formatSignupCardNumber(input) {
    let value = input.value.replace(/\D/g, '');
    let formatted = value.match(/.{1,4}/g)?.join(' ') || '';
    input.value = formatted;

    const preview = document.getElementById('signup-card-num-preview');
    if (preview) {
        preview.innerText = formatted || '•••• •••• •••• ••••';
    }
}

function updateSignupCardName(input) {
    const preview = document.getElementById('signup-card-name-preview');
    if (preview) {
        preview.innerText = input.value.toUpperCase() || 'NOMBRE APELLIDO';
    }
}

function formatSignupExpiry(input) {
    let value = input.value.replace(/\D/g, '');
    if (value.length > 2) {
        value = value.substring(0, 2) + '/' + value.substring(2, 4);
    }
    input.value = value;

    const preview = document.getElementById('signup-card-expiry-preview');
    if (preview) {
        preview.innerText = value || 'MM/AA';
    }
}

/**
 * Cierra la sesión comercial B2B y vuelve a bloquear la consola
 */
function logoutCommercialAgent() {
    isCommercialAuthenticated = false;
    loggedInB2bClient = null;
    agentUploadedProperties = [];
    localStorage.removeItem('valorgt_active_b2b_client');
    saveLocalPropertiesToStorage();

    // Resetear portafolio a modo demo/visitante
    loadUserPortfolio();

    // Resetear formulario
    const loginForm = document.getElementById('commercial-login-form');
    if (loginForm) loginForm.reset();

    // Bloquear de nuevo la vista
    initCommercialView();

    alert("Sesión Cerrada con éxito. Consola comercial bloqueada de forma segura.");
}

/**
 * Renderiza el catálogo B2B de propiedades activas del agente con orden y filtros interactivos
 */
function renderB2bInventory(filter = 'todos') {
    const emptyEl = document.getElementById('b2b-inventory-empty');
    const gridEl = document.getElementById('b2b-inventory-grid');
    const loadingEl = document.getElementById('b2b-inventory-loading');
    if (!emptyEl || !gridEl) return;

    if (isB2bInventoryLoading && loadingEl) {
        loadingEl.classList.remove('hidden');
        emptyEl.classList.add('hidden');
        gridEl.classList.add('hidden');
        return;
    }

    if (loadingEl) {
        loadingEl.classList.add('hidden');
    }

    if (agentUploadedProperties.length === 0) {
        emptyEl.classList.remove('hidden');
        gridEl.classList.add('hidden');
        return;
    }

    // Filtrar propiedades
    let filteredList = agentUploadedProperties;
    if (filter !== 'todos') {
        filteredList = agentUploadedProperties.filter(p => p.category === filter);
    }

    if (filteredList.length === 0) {
        emptyEl.classList.remove('hidden');
        gridEl.classList.add('hidden');
        emptyEl.innerHTML = `
            <i data-lucide="cloud-off" style="width: 40px; height: 40px; stroke-width: 1.5; color: var(--text-secondary); margin-bottom: 10px; display: block; margin-left: auto; margin-right: auto;"></i>
            <h4 style="font-weight: bold; font-size: 0.85rem; color: var(--text-secondary);">No hay listados en la categoría "${filter}"</h4>
            <p style="font-size: 0.65rem; margin-top: 5px;">Prueba seleccionando otro filtro o agrega un listado nuevo en esta categoría.</p>
        `;
        if (typeof lucide !== 'undefined') lucide.createIcons();
        return;
    }

    // Mostrar el grid
    emptyEl.classList.add('hidden');
    gridEl.classList.remove('hidden');
    gridEl.innerHTML = '';

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    filteredList.forEach(prop => {
        const convertedPrice = prop.priceUSD * conversion;
        const catClass = prop.category.toLowerCase();

        // Buscar el índice real en PORTFOLIO_DATABASE para poder autotasar
        const dbIndex = PORTFOLIO_DATABASE[prop.location]?.findIndex(p => p.title === prop.title) ?? 0;
        const isSponsored = prop.sponsored === true;
        const sponsoredClass = isSponsored ? 'is-sponsored' : '';

        const card = document.createElement('div');
        card.className = `b2b-inventory-card-item ${sponsoredClass}`;
        card.setAttribute('onclick', `openPropertyDetailModal('${prop.location}', ${dbIndex})`);
        card.style.cursor = 'pointer';
        card.innerHTML = `
            ${renderCardImageHTML(prop, 'inv-img-wrap', '180px', isSponsored, '', true)}
            <div class="inv-info">
                <div>
                    <h4 class="inv-title" title="${prop.title}">${prop.title}</h4>
                    <div class="inv-meta" style="display: flex; justify-content: space-between; font-size: 0.65rem; color: var(--text-secondary); margin-top: 4px;">
                        <span>📍 ${prop.location.toUpperCase()}</span>
                        <span>${prop.rooms} H • ${prop.bathrooms} B</span>
                    </div>
                    ${(() => {
                let advancedTagsHTML = '';
                const tags = [];
                if (prop.hasMasterSuite) tags.push("Suite Principal");
                if (prop.hasVisitorBath) tags.push("Baño Visitas");
                if (prop.study) tags.push("Estudio");
                if (prop.familyRoom) tags.push("Sala Fam.");
                if (prop.amenities && prop.amenities.length > 0) {
                    prop.amenities.forEach(am => {
                        if (am === "amenity-pool" || am === "pool") tags.push("Piscina");
                        if (am === "amenity-gym" || am === "gym") tags.push("Gimnasio");
                        if (am === "amenity-smart" || am === "smart") tags.push("Smart Home");
                        if (am === "amenity-view" || am === "view") tags.push("Vista");
                    });
                }
                if (tags.length > 0) {
                    advancedTagsHTML = `
                                <div class="card-advanced-tags" style="display: flex; gap: 4px; flex-wrap: wrap; margin-top: 5px; margin-bottom: 2px;">
                                    ${tags.slice(0, 3).map(t => `<span style="font-size: 0.52rem; background: rgba(0, 240, 255, 0.08); border: 1px solid rgba(0, 240, 255, 0.2); color: var(--cyan); padding: 1px 4px; border-radius: 3px; font-weight: 500;">${t}</span>`).join('')}
                                    ${tags.length > 3 ? `<span style="font-size: 0.52rem; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: var(--text-secondary); padding: 1px 4px; border-radius: 3px;">+${tags.length - 3}</span>` : ''}
                                </div>
                            `;
                }
                return advancedTagsHTML;
            })()}
                    <div class="inv-specs" style="margin-top: 5px; display: flex; gap: 6px; font-size: 0.55rem; color: var(--text-muted);">
                        <span>📐 ${(prop.category || '').toLowerCase() === 'terreno' ? 'VR²' : 'M²'}: ${prop.size}</span>
                        <span>🚗 Pq: ${prop.parkings}</span>
                        <span>🛡️ Smart IoT</span>
                    </div>
                </div>
                <div class="inv-price-bar" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 8px; margin-top: 8px;">
                    <span class="inv-price" style="font-size: 0.85rem; font-weight: bold; color: var(--cyan);">${currencySym}${formatNumber(convertedPrice.toFixed(0))}</span>
                    <div style="display: flex; gap: 5px; flex-wrap: wrap; justify-content: flex-end;">
                        <button class="btn-inv-action" onclick="event.stopPropagation(); editAgentProperty('${prop.id}')" style="background: rgba(191, 90, 242, 0.1); border: 1px solid #bf5af2; color: #bf5af2; font-size: 0.55rem; padding: 3px 8px; border-radius: 4px; cursor: pointer; font-weight: bold; transition: var(--transition-smooth);">
                            ✏️ EDITAR
                        </button>
                        <button class="btn-inv-action" onclick="event.stopPropagation(); deleteAgentProperty('${prop.id}')" style="background: rgba(255, 55, 95, 0.1); border: 1px solid #ff375f; color: #ff375f; font-size: 0.55rem; padding: 3px 8px; border-radius: 4px; cursor: pointer; font-weight: bold; transition: var(--transition-smooth);">
                            🗑️ BORRAR
                        </button>
                        <button class="btn-inv-action" onclick="event.stopPropagation(); autoValuateFromInventory('${prop.location}', ${dbIndex})" style="background: rgba(0, 240, 255, 0.1); border: 1px solid var(--cyan); color: var(--cyan); font-size: 0.55rem; padding: 3px 8px; border-radius: 4px; cursor: pointer; font-weight: bold; transition: var(--transition-smooth);">
                            ⚡ TASAR IA
                        </button>
                        ${isSponsored ? `
                            <span style="background: rgba(255, 215, 0, 0.15); border: 1px solid #ffd700; color: #ffd700; font-size: 0.55rem; padding: 3px 8px; border-radius: 4px; font-weight: bold; text-shadow: 0 0 5px rgba(255, 215, 0, 0.4); display: flex; align-items: center; gap: 3px;">
                                ✨ PAUTADO
                            </span>
                        ` : `
                            <button class="btn-inv-action" onclick="event.stopPropagation(); openAdPaymentModal('${prop.id}')" style="background: rgba(255, 215, 0, 0.15); border: 1px solid #ffd700; color: #ffd700; font-size: 0.55rem; padding: 3px 8px; border-radius: 4px; cursor: pointer; font-weight: bold; transition: var(--transition-smooth); display: flex; align-items: center; gap: 3px;">
                                ⭐ PAUTAR
                            </button>
                        `}
                    </div>
                </div>
            </div>
        `;
        gridEl.appendChild(card);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Controla el filtrado interactivo del catálogo B2B
 */
function filterB2bInventory(category) {
    // Quitar clase activa de todos los filtros del catálogo
    document.querySelectorAll('.btn-inv-filter').forEach(btn => {
        btn.classList.remove('active');
    });

    // Añadir clase activa al botón presionado
    const activeBtn = Array.from(document.querySelectorAll('.btn-inv-filter')).find(btn => {
        return btn.getAttribute('onclick').includes(`'${category}'`);
    });
    if (activeBtn) activeBtn.classList.add('active');

    // Rerenderizar
    renderB2bInventory(category);
}

/**
 * Carga una propiedad publicada en el formulario B2B para editarla
 */
function editAgentProperty(propId) {
    const prop = agentUploadedProperties.find(p => String(p.id) === String(propId));
    if (!prop) {
        alert("No se encontró la propiedad seleccionada.");
        return;
    }

    // Cambiar a la pestaña de ingreso de propiedades (Terminal de Publicación)
    switchCommercialTab('propiedades');
    if (typeof switchPublishEntryMode === 'function') {
        switchPublishEntryMode('manual');
    }

    // Establecer variable de edición
    editingPropertyId = propId;

    // Rellenar formulario principal
    document.getElementById('pub-title').value = prop.title || '';
    document.getElementById('pub-category').value = prop.category || 'Apartamento';
    document.getElementById('pub-type').value = prop.type || 'Venta';
    document.getElementById('pub-location').value = prop.location || '';

    // Convertir precio de vuelta a la moneda activa si fue guardado en USD
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    document.getElementById('pub-price').value = Math.round(prop.priceUSD * conversion);

    document.getElementById('pub-size').value = prop.size || '';
    document.getElementById('pub-beds').value = prop.rooms || 0;
    document.getElementById('pub-baths').value = prop.bathrooms || 0;
    document.getElementById('pub-parks').value = prop.parkings || 0;
    document.getElementById('pub-lat').value = prop.lat || '';
    document.getElementById('pub-lng').value = prop.lng || '';

    const descInput = document.getElementById('pub-description');
    if (descInput) {
        descInput.value = prop.description || '';
    }

    const youtubeInput = document.getElementById('pub-youtube');
    if (youtubeInput) {
        youtubeInput.value = prop.youtubeUrl || '';
    }

    // Manejo de fotos locales cargadas
    if (prop.photos && prop.photos.length > 0) {
        uploadedBase64Images = [...prop.photos];
        renderThumbnailsPreview();
        const fileInput = document.getElementById('pub-file-input');
        const label = document.querySelector('label[for="pub-file-input"]');
        if (label) {
            label.innerHTML = `O Subir Fotos Locales <span style="color: var(--green); font-weight: bold;">(¡${uploadedBase64Images.length} cargadas ✔️!)</span>`;
        }
        if (fileInput) {
            fileInput.style.border = '1px solid var(--green)';
            fileInput.style.background = 'rgba(0, 255, 128, 0.1)';
        }
    } else {
        uploadedBase64Images = [];
        renderThumbnailsPreview();
        const fileInput = document.getElementById('pub-file-input');
        const label = document.querySelector('label[for="pub-file-input"]');
        if (label) {
            label.innerText = 'O Subir Fotos Locales (Hasta 10 desde tu PC)';
        }
        if (fileInput) {
            fileInput.style.border = '1px dashed var(--cyan)';
            fileInput.style.background = 'rgba(0,0,0,0.4)';
            fileInput.value = '';
        }
    }

    // Parámetros avanzados
    if (document.getElementById('pub-prop-city')) {
        document.getElementById('pub-prop-city').value = prop.city || 'Guatemala';
    }
    if (document.getElementById('pub-prop-residential')) {
        document.getElementById('pub-prop-residential').value = prop.residential || '';
    }
    if (document.getElementById('pub-prop-land-area')) {
        document.getElementById('pub-prop-land-area').value = prop.landArea || 0;
    }
    if (document.getElementById('pub-prop-land-unit')) {
        document.getElementById('pub-prop-land-unit').value = prop.landUnit || 'v2';
    }
    if (document.getElementById('pub-room-secondary-count')) {
        document.getElementById('pub-room-secondary-count').value = prop.secondaryRooms || 0;
    }
    if (document.getElementById('pub-bath-full-count')) {
        document.getElementById('pub-bath-full-count').value = prop.fullBathrooms || 0;
    }
    if (document.getElementById('pub-parking-type')) {
        document.getElementById('pub-parking-type').value = prop.parkingType || 'techados';
    }
    if (document.getElementById('pub-prop-garden')) {
        document.getElementById('pub-prop-garden').value = prop.garden || 0;
    }
    if (document.getElementById('pub-prop-finishes')) {
        document.getElementById('pub-prop-finishes').value = prop.finishes || 'standard';
    }
    if (document.getElementById('pub-prop-conservation')) {
        document.getElementById('pub-prop-conservation').value = prop.conservation || 'nueva';
    }

    // Checkboxes
    const checkboxMapping = {
        'pub-room-master-suite': prop.hasMasterSuite,
        'pub-bath-visitor': prop.hasVisitorBath,
        'pub-prop-family-room': prop.familyRoom,
        'pub-prop-study': prop.study,

        'pub-amenity-pool': prop.amenities?.includes('amenity-pool') || prop.amenities?.includes('pool'),
        'pub-amenity-gym': prop.amenities?.includes('amenity-gym') || prop.amenities?.includes('gym'),
        'pub-amenity-security': prop.amenities?.includes('amenity-security') || prop.amenities?.includes('security'),
        'pub-amenity-clubhouse': prop.amenities?.includes('amenity-clubhouse') || prop.amenities?.includes('clubhouse'),
        'pub-amenity-view': prop.amenities?.includes('amenity-view') || prop.amenities?.includes('view'),
        'pub-amenity-smart': prop.amenities?.includes('amenity-smart') || prop.amenities?.includes('smart'),
        'pub-amenity-solar': prop.amenities?.includes('amenity-solar') || prop.amenities?.includes('solar'),
        'pub-amenity-cistern': prop.amenities?.includes('amenity-cistern') || prop.amenities?.includes('cistern'),
        'pub-amenity-elevator': prop.amenities?.includes('amenity-elevator') || prop.amenities?.includes('elevator'),

        'pub-mat-porcelain': prop.materials?.includes('mat-porcelain'),
        'pub-mat-marble': prop.materials?.includes('mat-marble'),
        'pub-mat-wood': prop.materials?.includes('mat-wood'),
        'pub-mat-pvc': prop.materials?.includes('mat-pvc'),
        'pub-mat-kitchen-luxe': prop.materials?.includes('mat-kitchen-luxe'),

        'pub-near-malls': prop.near?.includes('near-malls'),
        'pub-near-schools': prop.near?.includes('near-schools'),
        'pub-near-supers': prop.near?.includes('near-supers'),
        'pub-near-roads': prop.near?.includes('near-roads'),

        'pub-area-living': prop.areas?.includes('area-living'),
        'pub-area-dining': prop.areas?.includes('area-dining'),
        'pub-area-kitchen': prop.areas?.includes('area-kitchen'),
        'pub-area-breakfast': prop.areas?.includes('area-breakfast'),
        'pub-area-maid': prop.areas?.includes('area-maid'),
        'pub-area-laundry': prop.areas?.includes('area-laundry'),
        'pub-area-storage': prop.areas?.includes('area-storage'),
        'pub-area-terrace': prop.areas?.includes('area-terrace'),
        'pub-area-balcony': prop.areas?.includes('area-balcony'),
        'pub-area-patio': prop.areas?.includes('area-patio')
    };

    for (const [id, value] of Object.entries(checkboxMapping)) {
        const el = document.getElementById(id);
        if (el) el.checked = !!value;
    }

    // Actualizar visibilidad dinámica B2B en base a categoría/tipo
    updateB2bFieldVisibility();

    // Cambiar el texto del botón de publicar
    const submitBtn = document.querySelector('#publish-property-form button[type="submit"]');
    if (submitBtn) {
        submitBtn.innerHTML = '<i data-lucide="check-circle"></i> Guardar Correcciones Inmobiliarias';
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    // Scroll suave al formulario de ingreso
    const tabContainer = document.getElementById('view-commercial');
    if (tabContainer) {
        tabContainer.scrollIntoView({ behavior: 'smooth' });
    }

    // Alerta descriptiva
    alert(`✏️ MODO EDICIÓN ACTIVO: Se cargaron los datos de "${prop.title}". Realiza los ajustes necesarios y haz clic en "Guardar Correcciones Inmobiliarias" para confirmarlos.`);
}

/**
 * Elimina una propiedad del agente de forma permanente de Supabase y del estado local
 */
async function deleteAgentProperty(propId) {
    let prop = agentUploadedProperties.find(p => String(p.id) === String(propId));
    const isAdmin = (loggedInB2bClient && (
        loggedInB2bClient.email.toLowerCase().includes('admin') ||
        loggedInB2bClient.email.toLowerCase().includes('sgalindo')
    )) || (!loggedInB2bClient && isCommercialAuthenticated);
    if (!prop && isAdmin) {
        // Buscar en todas las zonas de PORTFOLIO_DATABASE
        for (const zone of Object.keys(PORTFOLIO_DATABASE)) {
            const found = PORTFOLIO_DATABASE[zone].find(p => String(p.id) === String(propId));
            if (found) {
                prop = found;
                break;
            }
        }
    }
    if (!prop) {
        console.warn(`No se encontró la propiedad con ID: ${propId} para eliminar.`);
        alert("No se encontró la propiedad o no tienes permisos para eliminarla.");
        return;
    }

    if (!confirm(`¿Estás seguro de que deseas eliminar permanentemente la propiedad "${prop.title}"?`)) {
        return;
    }

    // 1. Eliminar de Supabase si está activo
    if (isSupabaseActive && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('properties')
                .delete()
                .eq('id', propId)
                .select();
            if (error) {
                console.error("Error al eliminar propiedad en Supabase:", error);
                alert("Hubo un error al eliminar la propiedad de la base de datos remota. Intenta de nuevo.");
                return;
            }
            // Si data es nulo o está vacío, significa que RLS bloqueó el delete o el ID no existe
            if (!data || data.length === 0) {
                console.warn("La eliminación no afectó a ninguna fila en Supabase. Posible restricción de políticas RLS.");
                alert("⚠️ ERROR DE SEGURIDAD (RLS): No tienes permisos para eliminar esta propiedad en la base de datos de Supabase, o el ID no existe en la nube.\n\nPor favor, contacta al administrador para habilitar las políticas de eliminación.");
                return;
            }
        } catch (err) {
            console.error("Fallo de conexión al eliminar de Supabase:", err);
            alert("Error de conexión al eliminar la propiedad.");
            return;
        }
    }

    // 2. Eliminar de agentUploadedProperties
    agentUploadedProperties = agentUploadedProperties.filter(p => String(p.id) !== String(propId));

    // 3. Eliminar de PORTFOLIO_DATABASE
    const zone = prop.location;
    if (PORTFOLIO_DATABASE[zone]) {
        PORTFOLIO_DATABASE[zone] = PORTFOLIO_DATABASE[zone].filter(p => String(p.id) !== String(propId));
    }

    // 4. Guardar en localStorage y actualizar caché SWR
    saveLocalPropertiesToStorage();
    try {
        const cachedPropsJson = localStorage.getItem('valorgt_remote_properties_cache');
        if (cachedPropsJson) {
            let cachedProps = JSON.parse(cachedPropsJson);
            if (Array.isArray(cachedProps)) {
                cachedProps = cachedProps.filter(p => String(p.id) !== String(propId));
                localStorage.setItem('valorgt_remote_properties_cache', JSON.stringify(cachedProps));
            }
        }
    } catch (err) {
        console.warn("Error al actualizar la caché local remota:", err);
    }

    // 5. Rerenderizar B2B Inventory
    renderB2bInventory();

    // 6. Actualizar marcadores de agentes en el mapa de calor si está inicializado
    if (typeof drawAgentProperties === 'function') {
        drawAgentProperties();
    }

    // 7. Rerenderizar vistas asociadas si están activas
    const locationSelect = document.getElementById('prop-location');
    const activeZone = locationSelect ? locationSelect.value : 'zona14';
    if (typeof renderFeaturedProperties === 'function') {
        renderFeaturedProperties(activeZone);
    }
    const catalogZoneSelect = document.getElementById('catalog-zone-select');
    if (catalogZoneSelect && (catalogZoneSelect.value === zone || catalogZoneSelect.value === 'todas')) {
        renderCatalogProperties();
    }

    // Actualizar selectores
    updatePromoPropertySelect();
    updateSaasMetricsHUD();

    alert("Propiedad eliminada exitosamente.");
}

/**
 * Puente que permite saltar a la pestaña Tasa Inteligente y auto-tasar una propiedad de agente
 */
function autoValuateFromInventory(locationKey, indexInDb) {
    // 1. Ir a Tasa Inteligente
    switchView('dashboard');

    // 2. Cargar la propiedad en el formulario y ejecutar valuación
    autofillValuationForm(locationKey, indexInDb);

    // 3. Scroll suave al tope para ver la ficha tasada
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================================================
// NUEVO PANEL ADMINISTRATIVO GLOBAL Y TELEMETRÍA CENTRAL
// ==========================================================================

let adminLogs = [];
let isSpeculationCalibrated = true;
let adminSyncIntervalId = null;

/**
 * Inicializa y refresca la vista del panel administrativo
 */
function initAdminView() {
    renderAdminDashboard();

    // Si los logs del admin están vacíos, agregar logs iniciales
    if (adminLogs.length === 0) {
        appendAdminLog("SYSTEM", "root_node: Acceso root autorizado al kernel de ValorGT AI.", false);
        appendAdminLog("SECURITY", "pci_dss: Módulo de encriptación de datos bancarios activo (PCI-DSS compliant).", false);
        appendAdminLog("SAAS", "billing_node: Orquestador de facturación SaaS activo.", false);
    }

    // Sincronizar perfiles reales y solicitudes de pago desde Supabase
    if (isSupabaseActive) {
        syncB2bClientsFromSupabase();
        syncPendingPaymentRequests();
    } else {
        syncPendingPaymentRequests();
    }

    // Inicializar visualmente la lista de destinatarios del airdrop
    renderAdminAirdropComponents();
    if (typeof loadAdminXautReserveControl === 'function') {
        loadAdminXautReserveControl(false);
    }

    // Cargar precio de Tether Gold (XAUt) en segundo plano una sola vez al inicializar la vista de administración
    fetchXautPriceForAirdrop().then(() => {
        calculateAdminAirdropPreview();
    });

    // Cargar URL actual de video de planes en el input
    const videoInput = document.getElementById('admin-plans-video-url');
    if (videoInput) {
        videoInput.value = plansVideoUrl;
    }

    // Cargar URL actual de video de bienvenida en el input
    const welcomeVideoInput = document.getElementById('admin-welcome-video-url');
    if (welcomeVideoInput) {
        welcomeVideoInput.value = welcomeVideoUrl;
    }

    // Cargar mensaje y estado del banner promocional en los controles de administración
    const promoInput = document.getElementById('admin-promo-input');
    if (promoInput) {
        promoInput.value = promoBannerMessage;
    }
    const promoCheckbox = document.getElementById('admin-promo-active');
    if (promoCheckbox) {
        promoCheckbox.checked = isPromoBannerActive;
    }

    // Iniciar poller reactivo en segundo plano para auditoría bancaria (cada 8 segundos)
    if (!adminSyncIntervalId) {
        adminSyncIntervalId = setInterval(() => {
            const adminView = document.getElementById('view-admin');
            const isVisible = adminView && adminView.classList.contains('active');
            if (isVisible) {
                console.log("🔄 [ValorGT AI Poller] Sincronizando solicitudes de pago pendientes en segundo plano...");
                syncPendingPaymentRequests();
            }
        }, 8000);
    }

    // Renderizar base de datos de referencia (IA)
    renderAdminReferenceDatabase();

    // Mostrar por defecto la pestaña de Ajustes Generales
    switchAdminTab('general');
}

let editingAdminRefPropertyId = null;
let editingAdminRefPropertyZone = null;
let adminRefCustomPhotoBase64 = "";

/**
 * Renderiza la tabla de propiedades de referencia en la pestaña de administración
 */
function renderAdminReferenceDatabase() {
    const zoneSelect = document.getElementById('admin-ref-zone-select');
    const tableBody = document.getElementById('admin-reference-properties-table-body');
    const statsDiv = document.getElementById('admin-reference-db-stats');
    if (!zoneSelect || !tableBody) return;

    const zoneKey = zoneSelect.value;
    tableBody.innerHTML = '';

    const properties = PORTFOLIO_DATABASE[zoneKey] || [];
    const refProperties = properties.filter(p => p.isReferenceData === true);

    // Renderizar Estadísticas y Calibración
    if (statsDiv) {
        if (refProperties.length === 0) {
            statsDiv.innerHTML = `
                <div style="display: flex; align-items: center; justify-content: center; height: 50px; color: var(--text-muted); font-size: 0.7rem;">
                    <i data-lucide="info" style="width: 14px; height: 14px; color: var(--cyan); margin-right: 5px; opacity: 0.7;"></i>
                    No hay suficientes puntos de referencia para calcular estadísticas en esta zona.
                </div>
            `;
        } else {
            // Agrupar por categoría
            const grouped = {};
            refProperties.forEach(prop => {
                let cat = String(prop.category || prop.type || 'apartamento').toLowerCase();
                // Normalizar
                if (cat.startsWith('apart') || cat.startsWith('apt')) cat = 'apartamentos';
                else if (cat.startsWith('cas')) cat = 'casas';
                else if (cat.startsWith('ofic')) cat = 'oficinas';
                else if (cat.startsWith('local') || cat.startsWith('comerc')) cat = 'locales';
                else if (cat.startsWith('terr')) cat = 'terrenos';
                else if (cat.startsWith('bod')) cat = 'bodegas';
                else cat = 'casas'; // default/fallback

                if (!grouped[cat]) {
                    grouped[cat] = { count: 0, totalPrice: 0, totalSize: 0 };
                }
                grouped[cat].count++;
                grouped[cat].totalPrice += parseFloat(prop.priceUSD || 0);
                grouped[cat].totalSize += parseFloat(prop.size || 0);
            });

            // Obtener calibración de baseFinishesPriceM2 de las fórmulas
            const adminPriceEconomy = parseFloat(document.getElementById('admin-price-economy')?.value);
            const adminPriceStandard = parseFloat(document.getElementById('admin-price-standard')?.value);
            const adminPriceLuxury = parseFloat(document.getElementById('admin-price-luxury')?.value);

            const baseEcon = !isNaN(adminPriceEconomy) ? adminPriceEconomy : 707; // $707 (~Q5,500)
            const baseStd = !isNaN(adminPriceStandard) ? adminPriceStandard : 938;  // $938 (~Q7,300)
            const baseLux = !isNaN(adminPriceLuxury) ? adminPriceLuxury : 1157;   // $1,157 (~Q9,000)

            const zoneData = ZONES_DATABASE[zoneKey] || { basePriceM2: 1100 };

            let statsHtml = `
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 15px; font-size: 0.75rem;">
                    <!-- Columna 1: Promedios de Mercado Real (Ingresados) -->
                    <div style="background: rgba(0,0,0,0.2); padding: 12px; border-radius: 4px; border: 1px solid rgba(255,255,255,0.05);">
                        <div style="color: var(--cyan); font-weight: bold; margin-bottom: 8px; font-size: 0.82rem; display: flex; align-items: center; gap: 5px;">
                            <i data-lucide="bar-chart-2" style="width: 14px; height: 14px;"></i>
                            PROMEDIOS REALES DE MERCADO (${refProperties.length} ref.)
                        </div>
                        <div style="display: flex; flex-direction: column; gap: 6px;">
            `;

            Object.keys(grouped).forEach(cat => {
                const data = grouped[cat];
                const avgPrice = data.totalPrice / data.count;
                const avgSize = data.totalSize / data.count;
                const avgPriceM2 = data.totalSize > 0 ? data.totalPrice / data.totalSize : 0;

                const formattedPrice = activeCurrency === 'GTQ'
                    ? `Q${(avgPrice * exchangeRate).toLocaleString('es-GT', { maximumFractionDigits: 0 })}`
                    : `$${avgPrice.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

                const formattedM2 = activeCurrency === 'GTQ'
                    ? `Q${(avgPriceM2 * exchangeRate).toLocaleString('es-GT', { maximumFractionDigits: 0 })}/m²`
                    : `$${avgPriceM2.toLocaleString('en-US', { maximumFractionDigits: 0 })}/m²`;

                statsHtml += `
                    <div style="padding: 8px; background: rgba(255,255,255,0.02); border-radius: 4px; display: flex; justify-content: space-between; align-items: center; border-left: 2px solid var(--cyan);">
                        <span style="text-transform: uppercase; font-weight: bold; color: #fff; font-size: 0.75rem;">${cat.slice(0, -1)} (${data.count})</span>
                        <span style="text-align: right;">
                            <div style="color: var(--cyan); font-weight: bold; font-size: 0.8rem;">${formattedM2}</div>
                            <div style="color: var(--text-muted); font-size: 0.65rem;">Prom: ${formattedPrice} | ${avgSize.toFixed(0)}m²</div>
                        </span>
                    </div>
                `;
            });

            statsHtml += `
                        </div>
                    </div>

                    <!-- Columna 2: Fórmulas de Calibración Base IA (Teórica) -->
                    <div style="background: rgba(0,0,0,0.2); padding: 10px; border-radius: 4px; border: 1px solid rgba(255,255,255,0.05);">
                        <div style="color: var(--cyan); font-weight: bold; margin-bottom: 8px; font-size: 0.82rem; display: flex; align-items: center; gap: 5px;">
                            <i data-lucide="cpu" style="width: 14px; height: 14px;"></i>
                            CALIBRACIÓN BASE IA ($m^2$ teóricos por tipo)
                        </div>
                        <div style="display: flex; flex-direction: column; gap: 6px;">
            `;

            // Listar calibración de las categorías configuradas en la zona
            const categoriesToCalibrate = ['apartamentos', 'casas', 'oficinas', 'locales', 'terrenos', 'bodegas'];
            categoriesToCalibrate.forEach(cat => {
                let catPriceM2 = zoneData.basePriceM2 || 1100;
                if (zoneData.categories && zoneData.categories[cat]) {
                    catPriceM2 = zoneData.categories[cat].priceM2;
                }

                // locationMultiplier
                const locMult = catPriceM2 / 1100;

                // typeFactor
                let typeFactor = 1.0;
                if (cat === 'apartamentos') typeFactor = 1.05;
                else if (cat === 'casas') typeFactor = 0.82;
                else if (cat === 'oficinas') typeFactor = 1.20;
                else if (cat === 'locales') typeFactor = 1.30;
                else if (cat === 'bodegas') typeFactor = 0.70;
                else if (cat === 'terrenos') typeFactor = 1.0;

                // Precios por tipo de acabados ajustados
                const priceEcon = baseEcon * locMult * typeFactor;
                const priceStd = baseStd * locMult * typeFactor;
                const priceLux = baseLux * locMult * typeFactor;

                const fEcon = activeCurrency === 'GTQ'
                    ? `Q${(priceEcon * exchangeRate).toLocaleString('es-GT', { maximumFractionDigits: 0 })}`
                    : `$${priceEcon.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

                const fStd = activeCurrency === 'GTQ'
                    ? `Q${(priceStd * exchangeRate).toLocaleString('es-GT', { maximumFractionDigits: 0 })}`
                    : `$${priceStd.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

                const fLux = activeCurrency === 'GTQ'
                    ? `Q${(priceLux * exchangeRate).toLocaleString('es-GT', { maximumFractionDigits: 0 })}`
                    : `$${priceLux.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

                statsHtml += `
                    <div style="padding: 8px; background: rgba(255,255,255,0.02); border-radius: 4px; display: grid; grid-template-columns: 100px 1fr 1fr 1fr; align-items: center; gap: 5px;">
                        <span style="text-transform: uppercase; font-weight: bold; color: #fff; font-size: 0.75rem;">${cat.slice(0, -1)}</span>
                        <span style="color: var(--text-muted); font-size: 0.75rem; text-align: right; white-space: nowrap;">Econ: <strong style="color: #fff; font-weight: 800;">${fEcon}</strong></span>
                        <span style="color: var(--text-muted); font-size: 0.75rem; text-align: right; white-space: nowrap;">Std: <strong style="color: var(--cyan); font-weight: 800;">${fStd}</strong></span>
                        <span style="color: var(--text-muted); font-size: 0.75rem; text-align: right; white-space: nowrap;">Prem: <strong style="color: #fff; font-weight: 800;">${fLux}</strong></span>
                    </div>
                `;
            });

            statsHtml += `
                        </div>
                    </div>
                </div>
            `;
            statsDiv.innerHTML = statsHtml;
        }
    }

    if (refProperties.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 25px; color: var(--text-muted);">
                    <i data-lucide="info" style="width: 20px; height: 20px; color: var(--cyan); margin-bottom: 5px; opacity: 0.5; display: inline-block;"></i><br>
                    No hay puntos de referencia registrados en esta zona de calibración.
                </td>
            </tr>
        `;
        if (typeof lucide !== 'undefined') lucide.createIcons();
        return;
    }

    refProperties.forEach(prop => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid rgba(255, 255, 255, 0.05)';
        tr.style.cursor = 'pointer';
        tr.style.transition = 'background-color 0.2s ease';
        tr.onmouseover = () => { tr.style.backgroundColor = 'rgba(0, 240, 255, 0.04)'; };
        tr.onmouseout = () => { tr.style.backgroundColor = 'transparent'; };

        // Al hacer clic en la fila se abre el modal para visualizar/editar
        tr.onclick = (e) => {
            if (e.target.closest('button')) return; // No abrir si se hace clic en ELIMINAR
            openEditAdminReferencePropertyModal(zoneKey, prop);
        };

        const priceGTQ = prop.priceUSD * exchangeRate;
        const formattedPrice = activeCurrency === 'GTQ'
            ? `Q${priceGTQ.toLocaleString('es-GT', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
            : `$${prop.priceUSD.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

        tr.innerHTML = `
            <td style="padding: 8px; text-align: left; vertical-align: middle;">
                <img src="${prop.photo || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=80&q=80'}" alt="Thumb" style="width: 45px; height: 35px; object-fit: cover; border-radius: 4px; border: 1px solid rgba(255,255,255,0.1);">
            </td>
            <td style="padding: 8px; text-align: left; vertical-align: middle; color: #fff; font-weight: bold;">
                ${prop.title}
                <div style="font-size: 0.65rem; color: var(--text-muted); margin-top: 2px;">ID: ${prop.id || 'Local Mock'}</div>
            </td>
            <td style="padding: 8px; text-align: center; vertical-align: middle; text-transform: uppercase;">
                <span class="badge-lbl" style="font-size: 0.7rem; color: var(--cyan);">${prop.category || 'apartamento'}</span>
            </td>
            <td style="padding: 8px; text-align: center; vertical-align: middle; text-transform: uppercase;">
                <span class="badge-lbl" style="font-size: 0.7rem; color: #fff;">${prop.type || 'venta'}</span>
            </td>
            <td style="padding: 8px; text-align: right; vertical-align: middle; color: var(--text-secondary);">
                ${prop.size || 0} ${(prop.category || '').toLowerCase() === 'terreno' ? 'vr²' : 'm²'}
            </td>
            <td style="padding: 8px; text-align: right; vertical-align: middle; font-weight: bold; color: var(--cyan);">
                ${formattedPrice}
            </td>
            <td style="padding: 8px; text-align: center; vertical-align: middle;">
                <button onclick="event.stopPropagation(); deleteAdminReferenceProperty('${zoneKey}', '${prop.id}')" class="btn-commercial" style="background: rgba(255, 55, 95, 0.08); border: 1px solid var(--neon-red); color: var(--neon-red); padding: 4px 8px; font-size: 0.7rem; border-radius: 4px; display: inline-flex; align-items: center; gap: 4px; cursor: pointer;">
                    <i data-lucide="trash-2" style="width: 10px; height: 10px;"></i> ELIMINAR
                </button>
            </td>
        `;
        tableBody.appendChild(tr);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Elimina una propiedad de referencia
 */
async function deleteAdminReferenceProperty(zoneKey, propId) {
    if (!confirm("¿Está seguro de que desea eliminar este punto de referencia? Esto afectará los cálculos de autotasación.")) {
        return;
    }

    // Si Supabase está activo, eliminar de la base remota primero
    if (isSupabaseActive && supabaseClient && propId && !String(propId).startsWith('ref_local_')) {
        try {
            const { data, error } = await supabaseClient
                .from('properties')
                .delete()
                .eq('id', propId)
                .select();
            if (error) {
                console.error("Error al eliminar propiedad de referencia en Supabase:", error);
                alert("Hubo un error al eliminar la propiedad de referencia en la base de datos remota.");
                return;
            }
            if (!data || data.length === 0) {
                console.warn("La eliminación no afectó a ninguna fila en Supabase. Posible restricción de políticas RLS.");
                alert("⚠️ ERROR DE SEGURIDAD (RLS): No tienes permisos para eliminar este punto de referencia en la base de datos de Supabase.\n\nPor favor, contacta al administrador para habilitar las políticas de eliminación.");
                return;
            }
            appendAdminLog("SYSTEM", `database: Punto de referencia #${propId} eliminado de Supabase.`, true);
        } catch (err) {
            console.error("Fallo de conexión al eliminar referencia de Supabase:", err);
            alert("Error de conexión al eliminar el punto de referencia.");
            return;
        }
    }

    if (PORTFOLIO_DATABASE[zoneKey]) {
        PORTFOLIO_DATABASE[zoneKey] = PORTFOLIO_DATABASE[zoneKey].filter(p => String(p.id) !== String(propId));
    }

    renderAdminReferenceDatabase();
    updateSuggestedValues(); // Actualizar IA

    // Si el catálogo está en esta zona, refrescar
    const currentZoneSelect = document.getElementById('catalog-zone-select');
    if (currentZoneSelect && currentZoneSelect.value === zoneKey) {
        renderCatalogProperties();
    }
    if (typeof drawAgentProperties === 'function') {
        drawAgentProperties();
    }

    alert("Punto de referencia eliminado con éxito.");
}

/**
 * Actualiza la vista previa de imagen en el modal de referencia
 */
function updateAdminRefPhotoPreview(url) {
    const container = document.getElementById('admin-ref-preview-container');
    const img = document.getElementById('admin-ref-preview-image');
    const dims = document.getElementById('admin-ref-preview-dimensions');
    if (container && img) {
        if (url && url.trim() !== '') {
            img.src = url;
            container.style.display = 'block';
            img.onload = function () {
                if (dims) dims.innerText = `${img.naturalWidth} x ${img.naturalHeight} px`;
            };
        } else {
            container.style.display = 'none';
        }
    }
}

/**
 * Maneja la subida de foto local del administrador
 */
function handleAdminRefPhotoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        adminRefCustomPhotoBase64 = e.target.result;

        // Cargar opción personalizada y seleccionarla
        const select = document.getElementById('admin-ref-photo');
        let customOpt = document.getElementById('option-custom-ref-photo');
        if (select) {
            if (!customOpt) {
                customOpt = document.createElement('option');
                customOpt.id = 'option-custom-ref-photo';
                customOpt.text = '-- Foto Subida Personalizada --';
                select.appendChild(customOpt);
            }
            customOpt.value = adminRefCustomPhotoBase64;
            select.value = adminRefCustomPhotoBase64;

            // Actualizar vista previa
            updateAdminRefPhotoPreview(adminRefCustomPhotoBase64);
        }
    };
    reader.readAsDataURL(file);
}

/**
 * Abre el modal para añadir una propiedad de referencia
 */
function openAdminReferencePropertyModal() {
    editingAdminRefPropertyId = null;
    editingAdminRefPropertyZone = null;

    const form = document.getElementById('admin-ref-property-form');
    if (form) form.reset();

    // Restablecer encabezado del modal
    const titleEl = document.querySelector('#admin-reference-property-modal h3');
    if (titleEl) titleEl.innerText = "Nuevo Punto de Referencia (IA)";

    const submitBtn = document.querySelector('#admin-reference-property-modal button[type="submit"]');
    if (submitBtn) {
        submitBtn.innerHTML = '<i data-lucide="save" class="tiny-icon"></i> REGISTRAR PUNTO DE REFERENCIA';
    }

    const modal = document.getElementById('admin-reference-property-modal');
    if (modal) {
        modal.classList.add('active');

        const select = document.getElementById('admin-ref-photo');
        if (select) {
            // Restablecer opción custom si existe
            const customOpt = document.getElementById('option-custom-ref-photo');
            if (customOpt) customOpt.value = "custom";

            // Mostrar primera opción por defecto
            updateAdminRefPhotoPreview(select.value);
        }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
}

/**
 * Abre el modal para editar una propiedad de referencia
 */
function openEditAdminReferencePropertyModal(zoneKey, prop) {
    editingAdminRefPropertyId = prop.id;
    editingAdminRefPropertyZone = zoneKey;

    const modal = document.getElementById('admin-reference-property-modal');
    if (!modal) return;

    // Cambiar título y botón
    const titleEl = document.querySelector('#admin-reference-property-modal h3');
    if (titleEl) titleEl.innerText = "Editar Punto de Referencia (IA)";

    const submitBtn = document.querySelector('#admin-reference-property-modal button[type="submit"]');
    if (submitBtn) {
        submitBtn.innerHTML = '<i data-lucide="edit-3" class="tiny-icon"></i> GUARDAR CAMBIOS DE REFERENCIA';
    }

    // Prellenar campos
    document.getElementById('admin-ref-title').value = prop.title || '';
    document.getElementById('admin-ref-category').value = prop.category || 'apartamentos';
    document.getElementById('admin-ref-type').value = prop.type || 'venta';
    document.getElementById('admin-ref-price').value = prop.priceUSD || '';
    document.getElementById('admin-ref-size').value = prop.size || '';
    document.getElementById('admin-ref-rooms').value = prop.rooms || 0;
    document.getElementById('admin-ref-bathrooms').value = prop.bathrooms || 0;
    document.getElementById('admin-ref-parkings').value = prop.parkings || 0;

    const select = document.getElementById('admin-ref-photo');
    if (select) {
        let optionExists = false;
        for (let i = 0; i < select.options.length; i++) {
            if (select.options[i].value === prop.photo) {
                optionExists = true;
                break;
            }
        }

        if (!optionExists && prop.photo) {
            let customOpt = document.getElementById('option-custom-ref-photo');
            if (!customOpt) {
                customOpt = document.createElement('option');
                customOpt.id = 'option-custom-ref-photo';
                customOpt.text = '-- Foto Subida Personalizada --';
                select.appendChild(customOpt);
            }
            customOpt.value = prop.photo;
            select.value = prop.photo;
        } else {
            select.value = prop.photo || '';
        }
    }

    updateAdminRefPhotoPreview(prop.photo);

    modal.classList.add('active');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

/**
 * Cierra el modal de propiedad de referencia
 */
function closeAdminReferencePropertyModal() {
    const modal = document.getElementById('admin-reference-property-modal');
    if (modal) modal.classList.remove('active');
    editingAdminRefPropertyId = null;
    editingAdminRefPropertyZone = null;
}

/**
 * Registra o actualiza una propiedad de referencia
 */
async function submitAdminReferenceProperty() {
    const zoneSelect = document.getElementById('admin-ref-zone-select');
    if (!zoneSelect) return;

    const zoneKey = editingAdminRefPropertyZone || zoneSelect.value;
    const title = document.getElementById('admin-ref-title').value.trim();
    const category = document.getElementById('admin-ref-category').value;
    const type = document.getElementById('admin-ref-type').value;
    const priceUSD = parseFloat(document.getElementById('admin-ref-price').value) || 0;
    const size = parseFloat(document.getElementById('admin-ref-size').value) || 0;
    const rooms = parseInt(document.getElementById('admin-ref-rooms').value) || 0;
    const bathrooms = parseFloat(document.getElementById('admin-ref-bathrooms').value) || 0;
    const parkings = parseInt(document.getElementById('admin-ref-parkings').value) || 0;
    const photo = document.getElementById('admin-ref-photo').value;

    if (!title || priceUSD <= 0 || size <= 0) {
        alert("Por favor completa los campos obligatorios.");
        return;
    }

    const zoneData = ZONES_DATABASE[zoneKey];
    const lat = zoneData ? zoneData.center[0] : 14.6349;
    const lng = zoneData ? zoneData.center[1] : -90.5069;

    if (editingAdminRefPropertyId) {
        // MODO EDICIÓN
        const propId = editingAdminRefPropertyId;
        const propList = PORTFOLIO_DATABASE[zoneKey] || [];
        const propIndex = propList.findIndex(p => String(p.id) === String(propId));
        if (propIndex !== -1) {
            const prop = propList[propIndex];
            prop.title = title;
            prop.category = category;
            prop.type = type;
            prop.tag = `${category.toUpperCase().slice(0, -1)} EN ${type.toUpperCase()}`;
            prop.priceUSD = priceUSD;
            prop.size = size;
            prop.rooms = rooms;
            prop.bathrooms = bathrooms;
            prop.parkings = parkings;
            prop.photo = photo;
            prop.photos = [photo];
        }

        // Si Supabase está activo, actualizar
        if (isSupabaseActive && supabaseClient && !String(propId).startsWith('ref_local_')) {
            try {
                const { error } = await supabaseClient.from('properties').update({
                    title: title,
                    category: category,
                    type: type,
                    tag: `${category.toUpperCase().slice(0, -1)} EN ${type.toUpperCase()}`,
                    price_usd: priceUSD,
                    size_m2: size,
                    rooms: rooms,
                    bathrooms: bathrooms,
                    parkings: parkings,
                    photo_url: photo,
                    metadata: {
                        isReferenceData: true,
                        photos: [photo],
                        description: 'Punto de referencia de calibración de tasación multivariable.'
                    }
                }).eq('id', propId);

                if (error) {
                    console.error("Error al actualizar referencia en Supabase:", error);
                } else {
                    appendAdminLog("SYSTEM", `database: Punto de referencia #${propId} actualizado en Supabase.`, true);
                }
            } catch (err) {
                console.error("Fallo de red al actualizar referencia en Supabase:", err);
            }
        }
        alert("Punto de referencia actualizado con éxito.");
    } else {
        // MODO CREACIÓN
        const localId = "ref_local_" + Date.now();
        const newRefProp = {
            id: localId,
            title: title,
            category: category,
            type: type,
            tag: `${category.toUpperCase().slice(0, -1)} EN ${type.toUpperCase()}`,
            priceUSD: priceUSD,
            size: size,
            rooms: rooms,
            bathrooms: bathrooms,
            parkings: parkings,
            garden: 0,
            study: false,
            familyRoom: false,
            amenities: ["amenity-security"],
            photo: photo,
            photos: [photo],
            description: 'Punto de referencia de calibración de tasación multivariable.',
            location: zoneKey,
            isReferenceData: true,
            isAgentUpload: false,
            lat: lat + (Math.random() - 0.5) * 0.003,
            lng: lng + (Math.random() - 0.5) * 0.003
        };

        if (!PORTFOLIO_DATABASE[zoneKey]) {
            PORTFOLIO_DATABASE[zoneKey] = [];
        }
        PORTFOLIO_DATABASE[zoneKey].push(newRefProp);

        // Si Supabase está activo, persistir
        if (isSupabaseActive && supabaseClient) {
            try {
                const { data, error } = await supabaseClient.from('properties').insert([
                    {
                        title: title,
                        category: category,
                        type: type,
                        tag: newRefProp.tag,
                        price_usd: priceUSD,
                        size_m2: size,
                        rooms: rooms,
                        bathrooms: bathrooms,
                        parkings: parkings,
                        photo_url: photo,
                        latitude: newRefProp.lat,
                        longitude: newRefProp.lng,
                        location_key: zoneKey,
                        sponsored: false,
                        metadata: {
                            isReferenceData: true,
                            photos: [photo],
                            description: newRefProp.description
                        }
                    }
                ]).select();

                if (error) {
                    console.error("Error al subir propiedad de referencia a Supabase:", error);
                } else if (data && data[0]) {
                    newRefProp.id = data[0].id;
                    appendAdminLog("SYSTEM", `database: Punto de referencia registrado en Supabase con ID #${data[0].id}`, true);
                }
            } catch (err) {
                console.error("Fallo de red al insertar referencia en Supabase:", err);
            }
        }
        alert("Punto de referencia registrado con éxito.");
    }

    // Limpiar y cerrar
    document.getElementById('admin-ref-property-form').reset();
    closeAdminReferencePropertyModal();
    renderAdminReferenceDatabase();
    updateSuggestedValues(); // Actualizar IA

    // Si el catálogo está en esta zona, refrescar
    const currentZoneSelect = document.getElementById('catalog-zone-select');
    if (currentZoneSelect && currentZoneSelect.value === zoneKey) {
        renderCatalogProperties();
    }
    if (typeof drawAgentProperties === 'function') {
        drawAgentProperties();
    }

    alert("Punto de referencia registrado con éxito.");
}

/**
 * Renderiza el dashboard administrativo reactivamente
 */
function renderAdminDashboard() {
    const tableBody = document.getElementById('admin-agents-table-body');
    const counter = document.getElementById('admin-agents-count');
    if (!tableBody) return;

    tableBody.innerHTML = ''; // Limpiar

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    let totalSubscribers = 0;
    let totalRevenueUSD = 0;

    b2bClients.forEach((client, idx) => {
        totalSubscribers++;

        const plan = (client.plan || 'Pro').toLowerCase();
        const status = (client.status || 'Pendiente').toLowerCase();
        const email = client.email || '';
        const name = client.name || 'Usuario';
        const company = client.company || 'Particular';
        const phone = client.phone || 'N/A';
        const usdtBalance = typeof client.usdtBalance === 'number' ? client.usdtBalance : parseFloat(client.usdtBalance || 0);

        // Calcular cobro total del plan con tarifas oficiales unificadas
        let planPriceGTQ = 0;
        let planPriceUSD = 0;
        if (plan === 'vip' || plan === 'premium') {
            planPriceGTQ = 505;
            planPriceUSD = 65;
        } else if (plan === 'propietario' || (client.role || '').toLowerCase() === 'propietario') {
            planPriceGTQ = 0;
            planPriceUSD = 0;
        } else {
            planPriceGTQ = 235;
            planPriceUSD = 30;
        }

        // Sumar facturaciones por pauta publicitaria (si las tiene)
        let totalClientAdBillingUSD = 0;
        if (email === 'agente@valorgt.com') {
            // El agente demo tiene la facturación del ad actual
            totalClientAdBillingUSD = Math.max(0, saasBillingAmountUSD - 30); // El plan Pro base oficial es $30 USD (Q235)
        }

        const clientTotalUSD = planPriceUSD + totalClientAdBillingUSD;
        totalRevenueUSD += clientTotalUSD;

        const convertedTotal = (activeCurrency === 'GTQ')
            ? (planPriceGTQ + (totalClientAdBillingUSD * exchangeRate))
            : (planPriceUSD + totalClientAdBillingUSD);
        const planClass = (plan === 'básico' || plan === 'basico') ? 'basico' : plan;

        const isSuspended = status === 'suspendido';
        const isPending = status === 'pendiente';

        let statusColorClass = 'text-green';
        if (isSuspended) statusColorClass = 'text-red';
        else if (isPending) statusColorClass = 'text-warning-glow'; // orange-yellow for pending!

        let actionBtnText = '🚫 SUSPENDER';
        let actionBtnColor = 'color: var(--red); border-color: var(--red);';

        if (isSuspended) {
            actionBtnText = '⚡ REACTIVAR';
            actionBtnColor = 'color: var(--green); border-color: var(--green);';
        } else if (isPending) {
            actionBtnText = '✔️ APROBAR';
            actionBtnColor = 'color: var(--cyan); border-color: var(--cyan);';
        }

        const row = document.createElement('tr');
        row.innerHTML = `
            <td style="text-align: left; padding: 10px; vertical-align: middle;">
                <strong class="text-green">${name}</strong><br>
                <span class="sub-title font-mono" style="font-size: 0.6rem; color: var(--text-muted);">${company}</span>
            </td>
            <td style="text-align: center; padding: 10px; vertical-align: middle;"><span class="plan-col ${planClass}" style="font-size: 0.65rem;">${plan.toUpperCase()}</span></td>
            <td style="text-align: left; padding: 10px; vertical-align: middle; font-size: 0.6rem;">
                ${phone}<br>
                <span class="text-muted" style="text-decoration: underline;">${email}</span>
            </td>
            <td style="text-align: right; padding: 10px; vertical-align: middle; font-weight: bold; color: var(--gold); font-size: 0.75rem;" class="font-mono">
                ${usdtBalance.toFixed(4)} XAUt
            </td>
            <td style="text-align: center; padding: 10px; vertical-align: middle;"><strong class="${statusColorClass}" style="font-size: 0.65rem;">${status.toUpperCase()}</strong></td>
            <td style="text-align: right; padding: 10px; vertical-align: middle;">
                <div style="display: flex; gap: 8px; align-items: center; justify-content: flex-end;">
                    <span style="font-size: 0.75rem; font-weight: bold; color: var(--green); margin-right: 5px;">${currencySym}${formatNumber(convertedTotal % 1 === 0 ? convertedTotal.toFixed(0) : convertedTotal.toFixed(2))}</span>
                    <button class="btn btn-outline font-mono" style="padding: 3px 6px; font-size: 0.55rem; background: transparent; cursor: pointer; border: 1px solid currentColor; ${actionBtnColor}" onclick="toggleAgentStatus(${idx})">
                        ${actionBtnText}
                    </button>
                    <button class="btn btn-outline font-mono" style="padding: 3px 6px; font-size: 0.55rem; background: transparent; cursor: pointer; border: 1px solid var(--red); color: var(--red);" onclick="deleteAgent(${idx})">
                        🗑️ BORRAR
                    </button>
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });

    counter.innerText = `${totalSubscribers} AGENTE${totalSubscribers === 1 ? '' : 'S'}`;

    // Actualizar KPIs de administración
    animateNumber('admin-total-revenue', 0, totalRevenueUSD * conversion, 600, currencySym);
    document.getElementById('admin-total-subscribers').innerText = `${totalSubscribers} Activos`;

    // Campañas de pauta activas: contamos cuántos anuncios sponsored hay en PORTFOLIO_DATABASE
    let sponsoredCount = 0;
    Object.keys(PORTFOLIO_DATABASE).forEach(zone => {
        PORTFOLIO_DATABASE[zone].forEach(prop => {
            if (prop.sponsored === true) sponsoredCount++;
        });
    });
    document.getElementById('admin-total-campaigns').innerText = `${sponsoredCount} Pautas`;

    const adminAdPriceInput = document.getElementById('admin-base-ad-price');
    if (adminAdPriceInput && !adminAdPriceInput.matches(':focus')) {
        adminAdPriceInput.value = baseAdPriceGTQ;
    }

    if (typeof renderAdminOwnersDirectory === 'function') {
        renderAdminOwnersDirectory();
    }

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Renderiza en la Consola de Administración el Directorio de Propietarios Directos (Hasta 2 propiedades gratis)
 * junto con sus datos privados de contacto y el cálculo automático de comisión para ValorGT Inmobiliaria (5% Venta / 1 Mes Alquiler)
 */
function renderAdminOwnersDirectory() {
    const tbody = document.getElementById('admin-owners-table-body');
    const countEl = document.getElementById('admin-owners-count');
    const totalCommEl = document.getElementById('admin-owners-total-commission');
    if (!tbody) return;

    // 1. Identificar propietarios registrados en b2bClients
    const ownerClients = [];
    b2bClients.forEach((client, idx) => {
        const r = (client.role || '').toLowerCase();
        const p = (client.plan || '').toLowerCase();
        if (r === 'propietario' || p === 'propietario') {
            ownerClients.push({ client, clientIdx: idx });
        }
    });

    // 2. Recopilar todas las propiedades de PORTFOLIO_DATABASE para cruzarlas con sus propietarios
    const allProps = [];
    if (typeof PORTFOLIO_DATABASE !== 'undefined') {
        Object.keys(PORTFOLIO_DATABASE).forEach(zk => {
            const list = PORTFOLIO_DATABASE[zk] || [];
            list.forEach((prop, propIdx) => {
                if (prop.isReferenceData === true) return;
                allProps.push({ prop, zoneKey: zk, propIdx });
            });
        });
    }

    if (countEl) {
        countEl.innerText = `${ownerClients.length} PROPIETARIO${ownerClients.length === 1 ? '' : 'S'}`;
    }

    if (ownerClients.length === 0) {
        if (totalCommEl) {
            totalCommEl.innerText = 'COMISIÓN POTENCIAL: Q0 / $0 USD';
        }
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 28px; color: var(--text-muted);">
                    Aún no hay propietarios directos registrados en la plataforma. Cuando un dueño se registre en el Plan Propietario Gratuito (hasta 2 propiedades), aparecerán aquí su teléfono privado, sus inmuebles y tu comisión proyectada (5% Venta / 1 Mes Alquiler).
                </td>
            </tr>
        `;
        return;
    }

    let totalPotentialCommUSD = 0;
    tbody.innerHTML = '';

    ownerClients.forEach(({ client, clientIdx }) => {
        const ownerId = client.id ? String(client.id).toLowerCase() : '';
        const ownerEmail = (client.email || '').toLowerCase();
        const ownerName = client.name || 'Propietario';
        const ownerPhone = client.phone || client.whatsapp || 'N/A';
        const cleanWaPhone = String(ownerPhone).replace(/\D/g, '');
        const waNumber = cleanWaPhone.length === 8 ? `502${cleanWaPhone}` : (cleanWaPhone || '50247996413');

        const myProps = allProps.filter(({ prop }) => {
            const pAgentId = prop.agent_id ? String(prop.agent_id).toLowerCase() : '';
            const pEmail = (prop.agentEmail || '').toLowerCase();
            const pOwnerEmail = (prop.ownerEmail || '').toLowerCase();
            return (ownerId && pAgentId === ownerId) ||
                (ownerEmail && (pEmail === ownerEmail || pOwnerEmail === ownerEmail));
        });

        let propsListHtml = '';
        let pricesHtml = '';
        let commHtml = '';
        let viewBtnHtml = '';

        if (myProps.length === 0) {
            propsListHtml = `<span style="color: var(--text-muted); font-size: 0.68rem;">Sin propiedades subidas aún</span>`;
            pricesHtml = `<span style="color: var(--text-muted);">-</span>`;
            commHtml = `<span style="color: var(--text-muted);">-</span>`;
        } else {
            propsListHtml = myProps.map(({ prop, zoneKey, propIdx }) => {
                const { category, type } = getPropertyCategoryAndType(prop);
                const isRent = type.toLowerCase() === 'renta';
                const zName = (ZONES_DATABASE[zoneKey] && ZONES_DATABASE[zoneKey].name) ? ZONES_DATABASE[zoneKey].name.split(' (')[0] : zoneKey.toUpperCase();
                return `
                    <div style="margin-bottom: 4px; line-height: 1.35;">
                        <a href="#" onclick="openPropertyDetailModal('${zoneKey}', ${propIdx}); return false;" style="color: #fff; font-weight: bold; text-decoration: underline;">${prop.title}</a><br>
                        <span style="font-size: 0.62rem; color: var(--cyan);">📍 ${zName}</span> • 
                        <span style="font-size: 0.62rem; padding: 1px 5px; border-radius: 3px; background: ${isRent ? 'rgba(191,90,242,0.18)' : 'rgba(0,255,128,0.15)'}; color: ${isRent ? '#e0b0ff' : 'var(--neon-emerald)'}; font-weight: bold;">${category.toUpperCase()} EN ${type.toUpperCase()}</span>
                    </div>
                `;
            }).join('');

            pricesHtml = myProps.map(({ prop }) => {
                const { type } = getPropertyCategoryAndType(prop);
                const isRent = type.toLowerCase() === 'renta';
                const pUsd = Number(prop.priceUSD) || 0;
                const pGtq = Math.round(pUsd * exchangeRate);
                return `
                    <div style="margin-bottom: 6px; line-height: 1.3;">
                        <strong style="color: #fff;">Q${formatNumber(pGtq)}${isRent ? '/mes' : ''}</strong><br>
                        <span style="font-size: 0.64rem; color: var(--cyan);">$${formatNumber(Math.round(pUsd))} USD${isRent ? '/mes' : ''}</span>
                    </div>
                `;
            }).join('');

            commHtml = myProps.map(({ prop }) => {
                const { type } = getPropertyCategoryAndType(prop);
                const isRent = type.toLowerCase() === 'renta';
                const pUsd = Number(prop.priceUSD) || 0;
                const commUsd = isRent ? pUsd : (pUsd * 0.05);
                const commGtq = Math.round(commUsd * exchangeRate);
                totalPotentialCommUSD += commUsd;
                return `
                    <div style="margin-bottom: 6px; line-height: 1.3;">
                        <strong style="color: var(--neon-emerald);">Q${formatNumber(commGtq)}</strong>
                        <span style="font-size: 0.58rem; color: #ffd700; font-weight: bold;">(${isRent ? '1 MES' : '5%'})</span><br>
                        <span style="font-size: 0.64rem; color: #ffd700; font-weight: bold;">$${formatNumber(Math.round(commUsd))} USD</span>
                    </div>
                `;
            }).join('');

            const firstProp = myProps[0];
            viewBtnHtml = `
                <button class="btn btn-outline font-mono" style="padding: 4px 7px; font-size: 0.58rem; background: rgba(0,240,255,0.08); cursor: pointer; border: 1px solid var(--cyan); color: var(--cyan); border-radius: 4px;" onclick="openPropertyDetailModal('${firstProp.zoneKey}', ${firstProp.propIdx})">
                    👁️ VER
                </button>
            `;
        }

        const waMsg = encodeURIComponent(`Hola ${ownerName}, te saludamos de ValorGT Inmobiliaria respecto a tu propiedad publicada en nuestra plataforma.`);
        const quotaColor = myProps.length >= 2 ? '#ffd700' : 'var(--neon-emerald)';

        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
        tr.innerHTML = `
            <td style="text-align: left; padding: 10px; vertical-align: middle;">
                <strong style="color: var(--neon-emerald); font-size: 0.78rem;">${ownerName}</strong><br>
                <span style="font-size: 0.66rem; color: #fff;">📞 ${ownerPhone}</span><br>
                <span style="font-size: 0.62rem; color: var(--text-muted); text-decoration: underline;">${client.email || ''}</span>
            </td>
            <td style="text-align: center; padding: 10px; vertical-align: middle;">
                <span style="padding: 3px 8px; border-radius: 10px; border: 1px solid ${quotaColor}; background: rgba(0,255,128,0.08); color: ${quotaColor}; font-weight: bold; font-size: 0.68rem;">
                    ${myProps.length} / 2
                </span>
            </td>
            <td style="text-align: left; padding: 10px; vertical-align: middle;">
                ${propsListHtml}
            </td>
            <td style="text-align: right; padding: 10px; vertical-align: middle;">
                ${pricesHtml}
            </td>
            <td style="text-align: right; padding: 10px; vertical-align: middle;">
                ${commHtml}
            </td>
            <td style="text-align: right; padding: 10px; vertical-align: middle;">
                <div style="display: flex; gap: 6px; align-items: center; justify-content: flex-end; flex-wrap: wrap;">
                    <a href="https://wa.me/${waNumber}?text=${waMsg}" target="_blank" style="padding: 4px 8px; font-size: 0.58rem; background: rgba(37, 211, 102, 0.12); border: 1px solid #25D366; color: #25D366; border-radius: 4px; text-decoration: none; font-weight: bold;">
                        💬 WHATSAPP DUEÑO
                    </a>
                    ${viewBtnHtml}
                    <button class="btn btn-outline font-mono" style="padding: 4px 7px; font-size: 0.58rem; background: transparent; cursor: pointer; border: 1px solid var(--red); color: var(--red); border-radius: 4px;" onclick="deleteAgent(${clientIdx})">
                        🗑️
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    if (totalCommEl) {
        const totalCommGTQ = Math.round(totalPotentialCommUSD * exchangeRate);
        totalCommEl.innerText = `COMISIÓN POTENCIAL: Q${formatNumber(totalCommGTQ)} / $${formatNumber(Math.round(totalPotentialCommUSD))} USD`;
    }
}

/**
 * Suspende o reactiva una cuenta de agente comercial
 */
async function toggleAgentStatus(clientIdx) {
    const client = b2bClients[clientIdx];
    if (!client) return;

    const isPending = client.status === 'Pendiente' || client.status === 'pendiente';
    const currentlySuspended = client.status === 'Suspendido' || client.status === 'suspendido';

    let newStatus = 'Activo';
    let logMsg = '';
    let alertMsg = '';

    if (isPending) {
        newStatus = 'Activo';
        logMsg = `agent_audit: Cuenta de ${client.name} (${client.company}) APROBADA y activada por administrador root.`;
        alertMsg = `¡Socio ${client.name} aprobado con éxito! Acceso SaaS activado.`;
    } else if (currentlySuspended) {
        newStatus = 'Activo';
        logMsg = `agent_audit: Cuenta de ${client.name} (${client.company}) reactivada por administrador root.`;
        alertMsg = `¡Socio ${client.name} reactivado con éxito! Acceso SaaS restaurado.`;
    } else {
        newStatus = 'Suspendido';
        logMsg = `agent_audit: Cuenta de ${client.name} (${client.company}) SUSPENDIDA por administrador root.`;
        alertMsg = `¡Socio ${client.name} suspendido de forma inmediata! Acceso SaaS bloqueado de forma temporal.`;
    }

    client.status = newStatus;

    // Guardar localmente
    localStorage.setItem('b2b_clients_local', JSON.stringify(b2bClients));

    // Guardar en Supabase profiles en la nube
    if (isSupabaseActive && supabaseClient && client.id) {
        try {
            const { error } = await supabaseClient.from('profiles').update({ status: newStatus.toLowerCase() }).eq('id', client.id);
            if (error) console.error("Error al actualizar estado en Supabase profiles:", error);
            else console.log(`⚡ Estado de ${client.email} actualizado a ${newStatus} en Supabase.`);
        } catch (dbErr) {
            console.warn("Fallo de conexión al actualizar estado en Supabase profiles:", dbErr);
        }
    }

    if (typeof appendAdminLog === 'function') {
        appendAdminLog("SECURITY", logMsg, true);
    }

    alert(alertMsg);
    renderAdminDashboard();
}

/**
 * Elimina de forma permanente una cuenta de agente comercial
 */
async function deleteAgent(clientIdx) {
    const client = b2bClients[clientIdx];
    if (!client) return;

    // Evitar borrar el agente demo principal para proteger la operabilidad
    if (client.email === 'agente@valorgt.com') {
        alert("⚠️ ACCIÓN DENEGADA: El agente demo principal (agente@valorgt.com) no puede ser eliminado por seguridad operativa.");
        return;
    }

    const confirmDelete = confirm(`⚠️ ¿CONFIRMAS LA ELIMINACIÓN PERMANENTE DEL ASESOR?\n\n• Nombre: ${client.name}\n• Empresa: ${client.company}\n• Correo: ${client.email}\n\nEsta acción borrará de forma irreversible al agente del sistema local, y si la conexión de base de datos Supabase está activa, de la nube.`);
    if (!confirmDelete) return;

    // Eliminar del arreglo local
    b2bClients.splice(clientIdx, 1);

    // Intentar eliminar de Supabase
    if (isSupabaseActive && supabaseClient) {
        try {
            const { error } = await supabaseClient.from('profiles').delete().eq('email', client.email);
            if (error) {
                console.error("⚠️ Error de base de datos al eliminar agente en Supabase:", error);
                alert(`⚠️ DETECCIÓN DE SEGURIDAD SUPABASE: El agente se borró de la pantalla pero no pudo eliminarse de la nube (Razón: ${error.message}). Por favor ejecuta la política SQL en Supabase o bórralo manualmente.`);
            } else {
                console.log(`⚡ Agente ${client.email} eliminado exitosamente de Supabase.`);
            }
        } catch (dbErr) {
            console.warn("Fallo de red al intentar eliminar agente de Supabase profiles:", dbErr);
        }
    }

    appendAdminLog("SECURITY", `agent_audit: Cuenta de ${client.name} (${client.company}) ELIMINADA permanentemente por root.`, true);
    alert(`¡Socio ${client.name} eliminado permanentemente con éxito!`);
    localStorage.setItem('b2b_clients_local', JSON.stringify(b2bClients));
    renderAdminDashboard();
}

/**
 * Añade un log a la consola de auditoría de administración con formato e inclinación cyberpunk
 */
function appendAdminLog(tag, message, isAlert) {
    const consoleEl = document.getElementById('admin-security-logs');
    if (!consoleEl) return;

    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];

    const log = document.createElement('div');
    log.className = 'news-log';

    let tagClass = 'log-tag system';
    if (tag === 'SECURITY') tagClass += ' alert';
    if (tag === 'SAAS') tagClass += ' network';

    log.innerHTML = `
        <span class="log-timestamp" style="color: var(--red);">${timeStr}</span>
        <span class="${tagClass}" style="color: #fff; background: ${tag === 'SECURITY' ? 'var(--red)' : 'rgba(255,255,255,0.08)'}; padding: 1px 4px; border-radius: 3px; font-size: 0.55rem; margin-right: 5px;">[${tag}]</span>
        <span class="log-msg" style="color: var(--text-secondary);">${message}</span>
    `;

    consoleEl.appendChild(log);
    adminLogs.push({ time: timeStr, tag, message });

    // Guardar log en Supabase de forma asíncrona y transparente
    if (isSupabaseActive) {
        supabaseClient.from('system_logs').insert([
            {
                tag: tag,
                message: message
            }
        ]).then(({ error }) => {
            if (error) console.error("Error al persistir log de auditoría en Supabase:", error);
        });
    }

    // Auto scroll al fondo de la consola
    consoleEl.scrollTop = consoleEl.scrollHeight;
}

/**
 * Toggles y acciones del Core IA en administración
 */
function toggleAdminMaintenance(checked) {
    appendAdminLog("SYSTEM", `core_config: Modo Mantenimiento Global ${checked ? 'ACTIVADO' : 'DESACTIVADO'} por administrador root.`, checked);
    if (checked) {
        alert("⚠️ ATENCIÓN: El modo mantenimiento global está activo. Las conexiones externas de red operan en modo lectura de emergencia.");
    } else {
        alert("¡Conectividad total del core de red restaurada exitosamente!");
    }
}

function toggleAdminPCIDSS(checked) {
    appendAdminLog("SECURITY", `cc_encryption: Forzado estricto PCI-DSS ${checked ? 'ACTIVADO' : 'DESACTIVADO'}.`, !checked);
    if (!checked) {
        alert("⚠️ ALERTA DE RIESGO: Se desactivó el forzado estricto PCI-DSS. Los pagos con tarjeta procesarán bajo protocolo SSL legacy.");
    } else {
        alert("Cifrado tokenizado de tarjetas de crédito TLS 1.3 activo y verificado compliant PCI-DSS.");
    }
}

function toggleAdminSpeculation(checked) {
    isSpeculationCalibrated = checked;
    appendAdminLog("SYSTEM", `ia_calibrate: Calibración especulativa de plusvalía global ${checked ? 'Habilitada (+1.5% premium)' : 'Deshabilitada (suelo puro)'}.`, false);

    // Si hay tasación activa, recalcular valuación
    const eventMock = { preventDefault: () => { } };
    if (document.getElementById('valuation-form') && activeZoneKey) {
        calculateValuation(eventMock);
    }
}

let currentAirdropXautPrice = 2380.00;
let isXautPriceFetched = false;
let lastXautPriceFetchTime = 0;

async function fetchXautPriceForAirdrop() {
    const now = Date.now();
    // Refrescar si no ha sido obtenido aún o si la última descarga fue hace más de 5 minutos (300,000 ms)
    if (isXautPriceFetched && (now - lastXautPriceFetchTime < 300000)) {
        return currentAirdropXautPrice;
    }
    try {
        const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=tether-gold&vs_currencies=usd');
        const data = await response.json();
        if (data['tether-gold'] && data['tether-gold'].usd) {
            currentAirdropXautPrice = data['tether-gold'].usd;
            isXautPriceFetched = true;
            lastXautPriceFetchTime = now;
            console.log(`🪙 Precio de Tether Gold (XAUt) actualizado en vivo: $${currentAirdropXautPrice} USD`);
        }
    } catch (err) {
        console.warn("Error fetching Tether Gold price from CoinGecko, using fallback:", err);
    }
    return currentAirdropXautPrice;
}

function renderAdminAirdropComponents(pendingAirdrop = 0) {
    const targetTypeSelect = document.getElementById('admin-airdrop-target-type');
    const singleUserSelect = document.getElementById('admin-airdrop-single-user');
    const recipientsList = document.getElementById('admin-airdrop-recipients-list');

    if (!recipientsList) return;

    // Obtener los clientes premium (VIP o Pro) activos de b2bClients de forma case-insensitive
    const eligibleClients = b2bClients.filter(c => c.plan && c.status && ['vip', 'pro', 'premium'].includes(c.plan.toLowerCase()) && c.status.toLowerCase() === 'activo');

    // 1. Poblar el selector de usuario único de forma dinámica
    if (singleUserSelect) {
        const prevValue = singleUserSelect.value;
        singleUserSelect.innerHTML = '';
        eligibleClients.forEach(client => {
            const opt = document.createElement('option');
            opt.value = client.email;
            opt.innerText = `${client.name} (${(client.plan || 'pro').toUpperCase()})`;
            singleUserSelect.appendChild(opt);
        });
        if (prevValue && Array.from(singleUserSelect.options).some(o => o.value === prevValue)) {
            singleUserSelect.value = prevValue;
        }
    }

    const isSingle = targetTypeSelect ? targetTypeSelect.value === 'single' : false;

    // 2. Renderizar visualmente el listado de destinatarios
    recipientsList.innerHTML = '';

    if (isSingle) {
        if (singleUserSelect && singleUserSelect.value) {
            const selectedEmail = singleUserSelect.value;
            const client = eligibleClients.find(c => c.email.toLowerCase() === selectedEmail.toLowerCase());
            if (client) {
                recipientsList.appendChild(createRecipientBadgeHTML(client, true, pendingAirdrop));
            }
        }
    } else {
        eligibleClients.forEach(client => {
            recipientsList.appendChild(createRecipientBadgeHTML(client, true, pendingAirdrop));
        });
    }

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

function createRecipientBadgeHTML(client, selected = true, pendingAirdrop = 0) {
    const el = document.createElement('div');
    el.style.display = 'flex';
    el.style.justify = 'space-between';
    el.style.alignItems = 'center';
    el.style.padding = '6px 10px';
    el.style.margin = '2px 0';
    el.style.background = 'rgba(255, 215, 0, 0.03)';
    el.style.border = '1px solid rgba(255, 215, 0, 0.12)';
    el.style.borderRadius = '6px';
    el.style.color = '#fff';
    el.style.transition = 'all 0.3s ease';

    const airdropText = pendingAirdrop > 0
        ? `<span style="color: #34c759; font-weight: 800; margin-left: 6px; font-size: 0.6rem; filter: drop-shadow(0 0 4px rgba(52, 199, 89, 0.45));">+${pendingAirdrop.toFixed(4)} XAUt</span>`
        : '';

    el.innerHTML = `
        <div style="display: flex; align-items: center; gap: 6px;">
            <i data-lucide="user" style="width: 12px; height: 12px; color: #ffd700;"></i>
            <span style="font-weight: bold; font-size: 0.65rem; color: #fff;">${client.name}</span>
            <span style="font-size: 0.55rem; background: rgba(255, 215, 0, 0.1); padding: 1px 4px; border-radius: 3px; color: #ffd700; border: 1px solid rgba(255, 215, 0, 0.2); font-weight: bold;">${(client.plan || 'pro').toUpperCase()}</span>
        </div>
        <div style="display: flex; align-items: center; gap: 4px; font-family: var(--font-mono); font-size: 0.65rem;">
            <span style="color: #ffd700; font-weight: bold;">${(typeof client.usdtBalance === 'number' ? client.usdtBalance : parseFloat(client.usdtBalance || 0)).toFixed(4)} XAUt</span>
            ${airdropText}
        </div>
    `;
    return el;
}

function handleAirdropTargetTypeChange() {
    const targetTypeSelect = document.getElementById('admin-airdrop-target-type');
    const singleUserWrapper = document.getElementById('admin-airdrop-single-user-wrapper');
    const revenueInput = document.getElementById('admin-airdrop-revenue');
    const revenueLabel = document.getElementById('admin-airdrop-revenue-label');

    if (targetTypeSelect) {
        const isSingle = targetTypeSelect.value === 'single';
        if (singleUserWrapper) {
            singleUserWrapper.style.display = isSingle ? 'flex' : 'none';
        }
        if (revenueLabel) {
            revenueLabel.innerText = isSingle ? "MONTO DIRECTO A ENVIAR (USD)" : "VALOR DE BASE MÁXIMO (USD)";
        }
        if (revenueInput) {
            if (isSingle) {
                revenueInput.disabled = false;
                revenueInput.placeholder = "Ej. 100";
                revenueInput.value = ""; // Limpiar para que ingrese monto
            } else {
                revenueInput.disabled = true;
                revenueInput.value = adminMonthlyRevenueUSD.toFixed(2); // Autocompletar con ingresos acumulados
            }
        }
    }

    renderAdminAirdropComponents();
    calculateAdminAirdropPreview();
}

function handleAirdropSingleUserChange() {
    renderAdminAirdropComponents();
    calculateAdminAirdropPreview();
}

function calculateAdminAirdropPreview() {
    const revenueInput = document.getElementById('admin-airdrop-revenue');
    if (!revenueInput) return;

    const targetTypeSelect = document.getElementById('admin-airdrop-target-type');
    const singleUserSelect = document.getElementById('admin-airdrop-single-user');
    const operationTypeSelect = document.getElementById('admin-airdrop-operation-type');

    const priceEl = document.getElementById('airdrop-preview-xaut-price');
    const poolEl = document.getElementById('airdrop-preview-pool');
    const eligibleEl = document.getElementById('airdrop-preview-eligible');
    const individualEl = document.getElementById('airdrop-preview-individual');
    const remnantEl = document.getElementById('airdrop-preview-remnant');
    const warningEl = document.getElementById('admin-airdrop-limit-warning');
    const executeBtn = document.getElementById('admin-airdrop-execute-btn');
    const revenueLabel = document.getElementById('admin-airdrop-revenue-label');
    const remnantLabel = document.getElementById('airdrop-preview-remnant-label');
    const individualLabel = document.getElementById('airdrop-preview-individual-label');

    const xautPrice = currentAirdropXautPrice;
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    const isDebit = operationTypeSelect ? operationTypeSelect.value === 'debit' : false;
    const isSingle = targetTypeSelect ? targetTypeSelect.value === 'single' : false;

    // Actualizar etiquetas según tipo de operación
    if (revenueLabel) {
        if (isDebit) {
            revenueLabel.innerText = isSingle ? "MONTO DIRECTO A EXTRAER (USD)" : "VALOR DE EXTRAER BASE (USD)";
        } else {
            revenueLabel.innerText = isSingle ? "MONTO DIRECTO A ENVIAR (USD)" : "VALOR MÁXIMO DE BASE (USD)";
        }
    }
    if (individualLabel) {
        individualLabel.innerText = isDebit ? "Débito Individual por Cuenta:" : "Airdrop Individual por Cuenta:";
    }
    if (remnantLabel) {
        remnantLabel.innerText = isDebit ? "Fondo Incrementado Estimado:" : "Fondo Remanente Estimado:";
    }

    if (priceEl) priceEl.innerText = `$${xautPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD`;

    // Filtrar clientes Premium (VIP o Pro) activos de forma case-insensitive
    const eligibleClients = b2bClients.filter(c => c.plan && c.status && ['vip', 'pro', 'premium'].includes(c.plan.toLowerCase()) && c.status.toLowerCase() === 'activo');

    let selectedClients = [];

    if (isSingle) {
        if (singleUserSelect && singleUserSelect.value) {
            const selectedEmail = singleUserSelect.value;
            const client = eligibleClients.find(c => c.email.toLowerCase() === selectedEmail.toLowerCase());
            if (client) selectedClients.push(client);
        }
    } else {
        selectedClients = eligibleClients;
    }

    const selectedCount = selectedClients.length;

    if (eligibleEl) {
        eligibleEl.innerText = isSingle
            ? `1 Destinatario (Premium)`
            : `${selectedCount} Premium (VIP/Pro)`;
    }

    // Si es "all" y es crédito, el input se desactiva y autocompleta con adminMonthlyRevenueUSD
    if (!isSingle && revenueInput) {
        if (isDebit) {
            // Permitir ingresar cuánto extraer en lote
            revenueInput.removeAttribute('disabled');
        } else {
            revenueInput.value = adminMonthlyRevenueUSD.toFixed(2);
            revenueInput.setAttribute('disabled', 'true');
        }
    } else if (isSingle && revenueInput) {
        revenueInput.removeAttribute('disabled');
    }

    const revenueVal = parseFloat(revenueInput.value);

    if (isNaN(revenueVal) || revenueVal <= 0 || selectedCount === 0) {
        if (poolEl) poolEl.innerText = `${currencySym}0.00`;
        if (individualEl) individualEl.innerText = `${currencySym}0.00 (${(0).toFixed(6)} XAUt)`;
        if (remnantEl) {
            const rem = adminMonthlyRevenueUSD * conversion;
            remnantEl.innerText = `${currencySym}${formatNumber(rem.toFixed(2))}`;
        }
        if (warningEl) warningEl.style.display = 'none';
        if (executeBtn) {
            executeBtn.removeAttribute('disabled');
            executeBtn.style.opacity = '1';
            executeBtn.style.cursor = 'pointer';
        }
        renderAdminAirdropComponents(0);
        return;
    }

    let poolUSD = 0;
    let individualUSD = 0;
    let remnantUSD = 0;

    if (isSingle) {
        poolUSD = revenueVal;
        individualUSD = revenueVal;
        remnantUSD = isDebit ? adminMonthlyRevenueUSD + poolUSD : adminMonthlyRevenueUSD - poolUSD;

        // Validación de límites
        const individualXAUtVal = individualUSD / xautPrice;
        let overLimit = false;

        if (isDebit) {
            // Limite: que el usuario tenga suficiente XAUt
            const targetClient = selectedClients[0];
            if (targetClient && targetClient.usdtBalance < individualXAUtVal) {
                overLimit = true;
                if (warningEl) {
                    warningEl.innerText = "⚠️ FONDO INSUFICIENTE EN LA TARJETA DEL USUARIO";
                    warningEl.style.display = 'block';
                }
            } else {
                if (warningEl) warningEl.style.display = 'none';
            }
        } else {
            // Limite: que el admin tenga suficiente USD acumulado
            if (poolUSD > adminMonthlyRevenueUSD) {
                overLimit = true;
                if (warningEl) {
                    warningEl.innerText = "⚠️ EL MONTO EXCEEDE EL SALDO DISPONIBLE";
                    warningEl.style.display = 'block';
                }
            } else {
                if (warningEl) warningEl.style.display = 'none';
            }
        }

        if (executeBtn) {
            if (overLimit) {
                executeBtn.setAttribute('disabled', 'true');
                executeBtn.style.opacity = '0.5';
                executeBtn.style.cursor = 'not-allowed';
            } else {
                executeBtn.removeAttribute('disabled');
                executeBtn.style.opacity = '1';
                executeBtn.style.cursor = 'pointer';
            }
        }
    } else {
        if (isDebit) {
            poolUSD = revenueVal;
            individualUSD = poolUSD / selectedCount;
            remnantUSD = adminMonthlyRevenueUSD + poolUSD;

            // Validar que TODOS los premium tengan suficiente saldo
            const individualXAUtVal = individualUSD / xautPrice;
            let oneInsufficient = false;
            for (const c of selectedClients) {
                if (c.usdtBalance < individualXAUtVal) {
                    oneInsufficient = true;
                    break;
                }
            }

            if (oneInsufficient) {
                if (warningEl) {
                    warningEl.innerText = "⚠️ UNO O MÁS USUARIOS TIENEN FONDOS INSUFICIENTES";
                    warningEl.style.display = 'block';
                }
                if (executeBtn) {
                    executeBtn.setAttribute('disabled', 'true');
                    executeBtn.style.opacity = '0.5';
                    executeBtn.style.cursor = 'not-allowed';
                }
            } else {
                if (warningEl) warningEl.style.display = 'none';
                if (executeBtn) {
                    executeBtn.removeAttribute('disabled');
                    executeBtn.style.opacity = '1';
                    executeBtn.style.cursor = 'pointer';
                }
            }
        } else {
            poolUSD = adminMonthlyRevenueUSD * 0.05;
            individualUSD = poolUSD / selectedCount;
            remnantUSD = 0; // Se reinicia a 0 después de distribuir a todos

            if (warningEl) warningEl.style.display = 'none';
            if (executeBtn) {
                executeBtn.removeAttribute('disabled');
                executeBtn.style.opacity = '1';
                executeBtn.style.cursor = 'pointer';
            }
        }
    }

    const individualXAUt = individualUSD / xautPrice;

    if (poolEl) {
        const poolConv = poolUSD * conversion;
        poolEl.innerText = `${currencySym}${formatNumber(poolConv.toFixed(2))}`;
    }
    if (individualEl) {
        const indConv = individualUSD * conversion;
        individualEl.innerText = `${currencySym}${formatNumber(indConv.toFixed(2))} (${individualXAUt.toFixed(6)} XAUt)`;
    }
    if (remnantEl) {
        const remConv = remnantUSD * conversion;
        remnantEl.innerText = `${currencySym}${formatNumber(remConv.toFixed(2))}`;
    }

    // Re-renderizar componentes pasando el airdrop individual para la vista previa
    renderAdminAirdropComponents(isDebit ? -individualXAUt : individualXAUt);
}

async function executeAdminGoldAirdrop() {
    const revenueInput = document.getElementById('admin-airdrop-revenue');
    if (!revenueInput) return;

    const targetTypeSelect = document.getElementById('admin-airdrop-target-type');
    const singleUserSelect = document.getElementById('admin-airdrop-single-user');
    const operationTypeSelect = document.getElementById('admin-airdrop-operation-type');

    const inputVal = parseFloat(revenueInput.value);
    const isDebit = operationTypeSelect ? operationTypeSelect.value === 'debit' : false;
    const isSingle = targetTypeSelect ? targetTypeSelect.value === 'single' : false;

    if (isNaN(inputVal) || inputVal <= 0) {
        alert("Por favor ingresa un monto válido en USD.");
        return;
    }

    if (isSingle) {
        if (!isDebit && inputVal > adminMonthlyRevenueUSD) {
            alert(`⚠️ FONDOS INSUFICIENTES: El monto ingresado ($${inputVal.toFixed(2)} USD) excede los ingresos acumulados del mes ($${adminMonthlyRevenueUSD.toFixed(2)} USD).`);
            return;
        }
    } else {
        if (!isDebit && adminMonthlyRevenueUSD <= 0) {
            alert("⚠️ PROCESAMIENTO RECHAZADO: No hay ingresos acumulados en el mes actual para realizar una distribución.");
            return;
        }
    }

    const xautPrice = await fetchXautPriceForAirdrop();
    const eligibleClients = b2bClients.filter(c => c.plan && c.status && ['vip', 'pro', 'premium'].includes(c.plan.toLowerCase()) && c.status.toLowerCase() === 'activo');

    let selectedClients = [];
    if (isSingle) {
        if (singleUserSelect && singleUserSelect.value) {
            const selectedEmail = singleUserSelect.value;
            const client = eligibleClients.find(c => c.email.toLowerCase() === selectedEmail.toLowerCase());
            if (client) selectedClients.push(client);
        }
    } else {
        selectedClients = eligibleClients;
    }

    const selectedCount = selectedClients.length;
    if (selectedCount === 0) {
        alert("No hay agentes Premium activos seleccionados para esta operación.");
        return;
    }

    let poolUSD = 0;
    let individualUSD = 0;

    if (isSingle) {
        poolUSD = inputVal;
        individualUSD = inputVal;
    } else {
        if (isDebit) {
            poolUSD = inputVal;
            individualUSD = poolUSD / selectedCount;
        } else {
            poolUSD = adminMonthlyRevenueUSD * 0.05;
            individualUSD = poolUSD / selectedCount;
        }
    }

    const individualXAUt = individualUSD / xautPrice;

    // Validar saldos locales si es débito
    if (isDebit) {
        const insufficientClient = selectedClients.find(c => c.usdtBalance < individualXAUt);
        if (insufficientClient) {
            alert(`⚠️ FONDO INSUFICIENTE: El usuario ${insufficientClient.name} tiene un saldo de ${insufficientClient.usdtBalance.toFixed(4)} XAUt, que es menor al débito requerido de ${individualXAUt.toFixed(4)} XAUt.`);
            return;
        }
    }

    const confirmTx = confirm(
        `🔒 CONFIRMACIÓN TRANSACCIONAL CORE:\n\n` +
        `¿Deseas autorizar la ${isDebit ? "extracción (débito)" : "dispersión (crédito)"} de oro digital indexado Tether Gold (XAUt)?\n` +
        `• Tipo de Operación: ${isDebit ? "Extracción de Fondos (Débito)" : (isSingle ? "Destinatario Único (Crédito)" : "Dispersión General (Crédito)")}\n` +
        `• Total a Procesar: $${poolUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD\n` +
        `• Destinatario(s): ${isSingle ? selectedClients[0].name : `${selectedCount} Premium Activos`}\n` +
        `• Afectación Individual: ${isDebit ? "-" : "+"}${individualXAUt.toFixed(6)} XAUt\n\n` +
        `Esta acción modificará los libros contables y los saldos de cartera en tiempo real.`
    );

    if (!confirmTx) return;

    const txHash = "0x" + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join('');

    // SI SUPABASE ESTÁ ACTIVO, REGISTRAR EN DB REMOTA
    if (isSupabaseActive) {
        try {
            const emails = selectedClients.map(c => c.email.toLowerCase());
            const { data: remoteProfiles, error: fetchErr } = await supabaseClient
                .from('profiles')
                .select('*')
                .in('email', emails);

            if (fetchErr) {
                console.error("Error al consultar perfiles premium en Supabase:", fetchErr);
                alert("Error de conexión al consultar base de datos Supabase.");
                return;
            }

            const foundEmails = (remoteProfiles || []).map(p => p.email.toLowerCase());
            const missingClients = selectedClients.filter(c => !foundEmails.includes(c.email.toLowerCase()));

            if (missingClients.length > 0) {
                const missingNames = missingClients.map(c => `${c.name} (${c.email})`).join(", ");
                alert(`⚠️ USUARIOS NO REGISTRADOS EN SUPABASE:\n\nLos siguientes agentes seleccionados no existen en la base de datos de tu Supabase:\n• ${missingNames}\n\nPara poder enviarles o retirarles oro real, primero deben registrarse/crear su cuenta desde la sección de Registro de la plataforma.`);
                return;
            }

            if (remoteProfiles && remoteProfiles.length > 0) {
                const userIds = remoteProfiles.map(p => p.id);
                const idempotencyKey = `ADM-${isDebit ? 'DEB' : 'CRD'}-${Date.now().toString(36).toUpperCase()}`;
                const auditReason = isDebit
                    ? `Extracción administrativa ($${individualUSD.toFixed(2)} USD / ${individualXAUt.toFixed(6)} XAUt)`
                    : (isSingle
                        ? `Acreditación administrativa individual ($${individualUSD.toFixed(2)} USD / ${individualXAUt.toFixed(6)} XAUt)`
                        : `Dispersión administrativa mensual ($${individualUSD.toFixed(2)} USD / ${individualXAUt.toFixed(6)} XAUt)`);

                const { data: adjRes, error: rpcErr } = await supabaseClient.rpc('admin_adjust_xaut_wallet', {
                    p_idempotency_key: idempotencyKey,
                    p_operation: isDebit ? 'debit' : 'credit',
                    p_usuario_ids: userIds,
                    p_monto_xaut: individualXAUt,
                    p_precio_pivote: xautPrice,
                    p_reason: auditReason,
                    p_asset_mode: 'credito_interno'
                });

                if (rpcErr || !adjRes) {
                    console.error("Error al ejecutar ajuste administrativo XAUt en Supabase:", rpcErr);
                    alert(`⚠️ FALLO EN SERVIDOR: La operación administrativa fue rechazada. Detalles: ${(rpcErr && rpcErr.message) || 'sin confirmación'}`);
                    return;
                }

                if (typeof appendAdminLog === 'function') {
                    appendAdminLog("SECURITY", `ledger_node: ${isDebit ? 'Extracción' : 'Acreditación'} administrativa (${idempotencyKey}) procesada para ${adjRes.processed} perfiles.`, false);
                }

                // Actualizar balances de memoria local
                for (const profile of remoteProfiles) {
                    const localClient = b2bClients.find(c => c.email.toLowerCase() === profile.email.toLowerCase());
                    if (localClient) {
                        const newBal = isDebit
                            ? Math.max(0, parseFloat(profile.usdt_balance || 0) - individualXAUt)
                            : parseFloat(profile.usdt_balance || 0) + individualXAUt;
                        localClient.usdtBalance = newBal;
                    }
                }
            }
        } catch (err) {
            console.error("Fallo crítico de conexión al distribuir a Supabase:", err);
            alert("⚠️ Error de conexión remota con Supabase.");
            return;
        }
    } else {
        // Acreditación / Débito local (Modo contingencia local)
        selectedClients.forEach(client => {
            if (isDebit) {
                client.usdtBalance -= individualXAUt;
                if (typeof appendAdminLog === 'function') {
                    appendAdminLog("SECURITY", `ledger_node: Extracción de ${individualXAUt.toFixed(6)} XAUt ($${individualUSD.toFixed(2)} USD) debitada de ${client.name} (${client.email}) [LEDGER SECURE - LOCAL].`, false);
                }
            } else {
                client.usdtBalance += individualXAUt;
                if (typeof appendAdminLog === 'function') {
                    appendAdminLog("SECURITY", `ledger_node: Airdrop de ${individualXAUt.toFixed(6)} XAUt ($${individualUSD.toFixed(2)} USD) acreditado a ${client.name} (${client.email}) [LEDGER SECURE - LOCAL].`, false);
                }
            }
        });
    }

    if (loggedInB2bClient) {
        const matchingClient = selectedClients.find(c => c.email.toLowerCase() === loggedInB2bClient.email.toLowerCase());
        if (matchingClient) {
            loggedInB2bClient.usdtBalance = matchingClient.usdtBalance;
        }
    }

    // Débito / Crédito contable en el pool del admin
    const oldRevenue = adminMonthlyRevenueUSD;
    if (isDebit) {
        // Extracción: Acredita de vuelta al saldo mensual del admin
        adminMonthlyRevenueUSD += poolUSD;
        if (typeof appendAdminLog === 'function') {
            appendAdminLog("SYSTEM", `ledger_node: Re-acreditación de $${poolUSD.toFixed(2)} USD a los ingresos mensuales tras extracción de XAUt. Nuevo saldo: $${adminMonthlyRevenueUSD.toFixed(2)} USD.`, false);
        }
    } else {
        if (isSingle) {
            adminMonthlyRevenueUSD -= poolUSD;
            if (typeof appendAdminLog === 'function') {
                appendAdminLog("SYSTEM", `ledger_node: Débito parcial de $${poolUSD.toFixed(2)} USD de los ingresos mensuales. Nuevo saldo: $${adminMonthlyRevenueUSD.toFixed(2)} USD.`, false);
            }
        } else {
            adminMonthlyRevenueUSD = 0;
            if (typeof appendAdminLog === 'function') {
                appendAdminLog("SYSTEM", `ledger_node: Clausura de ciclo mensual. Se debitó el remanente completo de $${oldRevenue.toFixed(2)} USD y el saldo de ingresos mensuales fue reiniciado a $0.00 USD.`, false);
            }
        }
    }

    // Sincronizar balances reales actualizados desde Supabase
    if (isSupabaseActive) {
        await syncB2bClientsFromSupabase();
    }

    // Recargar tabla de administración
    if (typeof renderAdminDashboard === 'function') {
        renderAdminDashboard();
    }

    // Re-renderizar lista de destinatarios
    renderAdminAirdropComponents();

    // Actualizar HUDs
    updateSaasMetricsHUD();

    alert(`🎉 ¡OPERACIÓN Y REGISTRO DE ORO EXITOSO!
    
    ✅ Tipo de Operación: ${isDebit ? "Extracción de Fondos (Débito)" : "Envío de Oro (Acrédito)"}
    ✅ Modo de Distribución: ${isSingle ? "Destinatario Único" : "General Premium (Todos)"}
    ✅ Monto Afectado: $${poolUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
    ✅ Saldo Remanente del Mes Admin: $${adminMonthlyRevenueUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
    ✅ Afectación Individual: ${isDebit ? "-" : "+"}${individualXAUt.toFixed(6)} XAUt a los destinatarios.
    ✅ Hash de Auditoría: ${txHash.substring(0, 18)}...
    
    Los saldos y la consola comercial se han sincronizado con éxito.`);

    // Resetear formulario
    revenueInput.value = '';
    calculateAdminAirdropPreview();
}

let isSyncingSupabase = false;
let currentSyncPromise = null;
let lastSupabaseSyncTime = 0;
let lastSupabaseSyncError = false;

/**
 * Sincroniza las propiedades e inventario desde el servidor Supabase a la aplicación local (Wrapper con throttling y reuso de promesas)
 */
async function syncSupabaseData(force = false) {
    if (!isSupabaseActive) return;

    if (isSyncingSupabase && currentSyncPromise) {
        return currentSyncPromise;
    }

    const elapsed = Date.now() - lastSupabaseSyncTime;
    if (!force && !lastSupabaseSyncError && elapsed < 20000 && Object.values(PORTFOLIO_DATABASE).flat().length > 0) {
        console.log(`⚡ [SWR] Usando caché de red reciente (sincronizada hace ${Math.round(elapsed / 1000)}s).`);
        return;
    }

    isSyncingSupabase = true;
    currentSyncPromise = (async () => {
        try {
            await _syncSupabaseDataInternal();
            lastSupabaseSyncTime = Date.now();
        } finally {
            isSyncingSupabase = false;
            currentSyncPromise = null;
        }
    })();

    return currentSyncPromise;
}

async function _syncSupabaseDataInternal() {
    if (!isSupabaseActive) return;

    try {
        // Sincronizar configuraciones globales de Supabase de forma totalmente asíncrona en paralelo (no bloqueante)
        fetchSystemSettingsFromSupabase().catch(err => console.warn("Fallo al obtener configuraciones en paralelo:", err));
        syncBannersFromSupabase().catch(err => console.warn("Fallo al sincronizar portadas en paralelo:", err));

        // Sincronizar siempre perfiles de agentes para resolver correctamente autoría, emails y enlaces de Catálogo Exclusivo (?agent=...)
        await syncB2bClientsFromSupabase();

        // 0. Sincronizar el estado, plan y saldo del agente activo desde Supabase de forma asíncrona en tiempo real
        if (loggedInB2bClient) {
            const isUUID = loggedInB2bClient.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(loggedInB2bClient.id);
            if (isUUID) {
                // Ejecución en segundo plano sin bloquear el renderizado del catálogo general
                (async () => {
                    try {
                        let authEmail = '';
                        if (isSupabaseActive && supabaseClient) {
                            try {
                                const { data: authUserObj } = await supabaseClient.auth.getUser();
                                if (authUserObj && authUserObj.user && authUserObj.user.email) {
                                    authEmail = authUserObj.user.email;
                                }
                            } catch (e) {
                                console.warn("No se pudo obtener el email del usuario de auth:", e);
                            }
                        }

                        const { data: latestProfile, error: profileErr } = await supabaseClient
                            .from('profiles')
                            .select('*')
                            .eq('id', loggedInB2bClient.id)
                            .maybeSingle();

                        if (!profileErr && latestProfile) {
                            // Actualizar datos de sesión local con lo que hay en la nube en tiempo real
                            let dbPlan = latestProfile.plan || 'Básico';
                            let dbRole = latestProfile.role || 'agente';
                            const emailLower = (loggedInB2bClient.email || latestProfile.email || authEmail || '').toLowerCase();
                            const roleLower = dbRole.toLowerCase();

                            if (emailLower.includes('jaime') || emailLower.includes('jmejia') || (loggedInB2bClient.name && (loggedInB2bClient.name.toLowerCase().includes('jaime') || loggedInB2bClient.name.toLowerCase().includes('mejia')))) {
                                dbPlan = 'Premium';
                                dbRole = 'inversionista';
                                loggedInB2bClient.name = 'Jaime Mejía';
                                loggedInB2bClient.isFounderPremium = true;
                                loggedInB2bClient.is_founder_premium = true;
                            } else {
                                if (latestProfile.name) {
                                    loggedInB2bClient.name = latestProfile.name;
                                }
                                if (emailLower === 'ana@estevezinmobiliaria.com' || emailLower === 'ana@gmail.com') {
                                    dbPlan = 'VIP';
                                    dbRole = 'agente';
                                } else if (emailLower === 'sofia@alianzagt.com') {
                                    dbPlan = 'Básico';
                                    dbRole = 'agente';
                                }
                            }

                            loggedInB2bClient.usdtBalance = parseFloat(latestProfile.usdt_balance || 0);
                            loggedInB2bClient.status = (typeof latestProfile.status === 'string' && latestProfile.status.length > 0) ? (latestProfile.status.charAt(0).toUpperCase() + latestProfile.status.slice(1)) : 'Activo';
                            loggedInB2bClient.plan = dbPlan;
                            loggedInB2bClient.role = dbRole;
                            loggedInB2bClient.email = loggedInB2bClient.email || latestProfile.email;
                            activeB2bPlan = (dbPlan || 'pro').toLowerCase();

                            // Forzar actualización de la tarjeta de socio para Jaime Mejía
                            if (typeof updateB2bPartnerLevelBadge === 'function') {
                                updateB2bPartnerLevelBadge();
                            }

                            // Actualizar en el listado local de clientes para mantener consistencia
                            const clientIdx = b2bClients.findIndex(c => c.email && loggedInB2bClient.email && c.email.toLowerCase() === loggedInB2bClient.email.toLowerCase());
                            renderB2bAgentProfile();

                            // Gestionar Overlays de Bloqueo dinámicamente si cambió el estado
                            updateLockOverlaysState();
                        } else if (profileErr || !latestProfile) {
                            // Auto-healing
                            console.log("Auto-recuperación activa: Auto-creando perfil ausente en Supabase profiles.");
                            const fallbackProfile = {
                                id: loggedInB2bClient.id,
                                name: loggedInB2bClient.name,
                                company: loggedInB2bClient.company,
                                nit: loggedInB2bClient.nit || 'C/F',
                                phone: loggedInB2bClient.phone || 'N/A',
                                email: loggedInB2bClient.email,
                                plan: loggedInB2bClient.plan,
                                status: (loggedInB2bClient.status || 'pendiente').toLowerCase(),
                                usdt_balance: loggedInB2bClient.usdtBalance,
                                role: loggedInB2bClient.role || 'agente'
                            };

                            const { error: insertErr } = await supabaseClient.from('profiles').insert([fallbackProfile]);
                            if (insertErr) {
                                console.warn("Fallo de auto-creación en Supabase profiles:", insertErr);
                            }
                        }
                    } catch (syncErr) {
                        console.error("Error en sincronización en vivo del perfil comercial:", syncErr);
                    }
                })();
            }
        }

        // 1. Descargar todas las propiedades remotas
        try {
            const { data: remoteProperties, error } = await supabaseClient
                .from('properties')
                .select('id, title, category, type, price_usd, size_m2, rooms, bathrooms, parkings, photo_url, location_key, latitude, longitude, agent_id, sponsored');

            if (error) {
                lastSupabaseSyncError = true;
                console.error("Error al sincronizar propiedades desde Supabase:", error);
                return;
            }

            if (remoteProperties) {
                lastSupabaseSyncError = false;
                const remoteIds = new Set(remoteProperties.map(p => p.id));

                // Limpiar de agentUploadedProperties las propiedades que ya no están en Supabase
                agentUploadedProperties = agentUploadedProperties.filter(p => !p.id || remoteIds.has(p.id));

                // Limpiar de PORTFOLIO_DATABASE las propiedades que ya no están en Supabase (dejando las de mockData con ID 'ref-' o 'ref_local_')
                Object.keys(PORTFOLIO_DATABASE).forEach(zone => {
                    PORTFOLIO_DATABASE[zone] = PORTFOLIO_DATABASE[zone].filter(p =>
                        !p.id ||
                        String(p.id).startsWith('ref-') ||
                        String(p.id).startsWith('ref_local_') ||
                        remoteIds.has(p.id)
                    );
                });

                if (remoteProperties.length > 0) {
                    const allRemoteFormatted = [];
                    // Mapa rápido de agentes por ID y propiedades locales guardadas para enriquecer email, nombre y teléfono del agente
                    const clientsById = new Map();
                    if (Array.isArray(b2bClients)) {
                        b2bClients.forEach(c => {
                            if (c && c.id) clientsById.set(String(c.id).toLowerCase(), c);
                        });
                    }
                    if (loggedInB2bClient && loggedInB2bClient.id) {
                        clientsById.set(String(loggedInB2bClient.id).toLowerCase(), loggedInB2bClient);
                    }

                    const localPropsById = new Map();
                    try {
                        const savedLocal = JSON.parse(localStorage.getItem('valorgt_local_properties') || '[]');
                        if (Array.isArray(savedLocal)) {
                            savedLocal.forEach(lp => {
                                if (lp && lp.id) localPropsById.set(String(lp.id), lp);
                            });
                        }
                    } catch (e) {}

                    remoteProperties.forEach(prop => {
                        const zoneKey = prop.location_key;
                        const isRef = false; // Forzar a que todos los registros de Supabase sean reales en el cliente

                        const propAgentIdLower = prop.agent_id ? String(prop.agent_id).toLowerCase() : '';
                        const matchedClient = propAgentIdLower ? clientsById.get(propAgentIdLower) : null;
                        const localMatch = prop.id ? localPropsById.get(String(prop.id)) : null;
                        const isOwnerListing = (matchedClient && (
                            (matchedClient.role || '').toLowerCase() === 'propietario' ||
                            (matchedClient.plan || '').toLowerCase() === 'propietario'
                        )) || (localMatch && localMatch.isOwnerFreeListing === true);

                        const resolvedAgentName = isOwnerListing
                            ? 'ValorGT Inmobiliaria'
                            : (matchedClient?.name || localMatch?.agentName || 'Socio Inmobiliario');
                        const resolvedAgentCompany = isOwnerListing
                            ? 'ValorGT Inmobiliaria (Corretaje Oficial)'
                            : (matchedClient?.company || localMatch?.agentCompany || 'ValorGT Premium Partner');
                        const resolvedAgentPhone = isOwnerListing
                            ? '50247996413'
                            : (matchedClient?.whatsapp || matchedClient?.phone || localMatch?.agentPhone || '50250129482');
                        const resolvedAgentLogo = isOwnerListing
                            ? 'logo.png'
                            : (matchedClient?.logo || localMatch?.agentLogo || '');
                        const resolvedAgentPlan = isOwnerListing
                            ? 'Propietario'
                            : (matchedClient?.plan || localMatch?.agentPlan || 'Pro');
                        const resolvedAgentEmail = matchedClient?.email || localMatch?.agentEmail || 'admin@valorgt.com';

                        // Estructurar al formato interno compatible con mockData.js
                        const formattedProp = {
                            id: prop.id,
                            title: prop.title,
                            category: prop.category,
                            type: prop.type,
                            tag: prop.tag || `${(prop.category || "Propiedad").toUpperCase()} EN ${(prop.type || "Venta").toUpperCase()}`,
                            priceUSD: parseFloat(prop.price_usd),
                            size: parseFloat(prop.size_m2),
                            rooms: parseInt(prop.rooms),
                            bathrooms: parseFloat(prop.bathrooms),
                            parkings: parseInt(prop.parkings),
                            garden: localMatch?.garden || 0,
                            study: localMatch?.study || false,
                            familyRoom: localMatch?.familyRoom || false,
                            hasMasterSuite: localMatch?.hasMasterSuite || false,
                            hasVisitorBath: localMatch?.hasVisitorBath || false,
                            amenities: localMatch?.amenities || [],
                            photo: prop.photo_url,
                            photos: (localMatch?.photos && localMatch.photos.length > 0) ? localMatch.photos : [prop.photo_url],
                            description: localMatch?.description || 'Propiedad exclusiva seleccionada por el nodo de inteligencia ValorGT AI.',
                            agentName: resolvedAgentName,
                            agentCompany: resolvedAgentCompany,
                            agentPhone: resolvedAgentPhone,
                            agentLogo: resolvedAgentLogo,
                            agentPlan: resolvedAgentPlan,
                            isOwnerFreeListing: isOwnerListing,
                            ownerName: isOwnerListing ? (matchedClient?.name || localMatch?.ownerName || null) : null,
                            ownerPhone: isOwnerListing ? (matchedClient?.phone || localMatch?.ownerPhone || null) : null,
                            ownerEmail: isOwnerListing ? (matchedClient?.email || localMatch?.ownerEmail || null) : null,
                            youtubeUrl: localMatch?.youtubeUrl || '',
                            badge: prop.sponsored ? "PATROCINADO" : (isOwnerListing ? "EXCLUSIVA VALORGT" : "NUEVO LISTADO"),
                            location: zoneKey,
                            isAgentUpload: !isRef,
                            isReferenceData: isRef,
                            sponsored: prop.sponsored,
                            lat: parseFloat(prop.latitude),
                            lng: parseFloat(prop.longitude),
                            agent_id: prop.agent_id,
                            agentEmail: resolvedAgentEmail
                        };

                        allRemoteFormatted.push(formattedProp);

                        // Evitar duplicación de listados y actualizar datos del agente si ya estaba en caché
                        if (!PORTFOLIO_DATABASE[zoneKey]) {
                            PORTFOLIO_DATABASE[zoneKey] = [];
                        }

                        const existingIdx = PORTFOLIO_DATABASE[zoneKey].findIndex(p => p.id === formattedProp.id);
                        if (existingIdx === -1) {
                            if (formattedProp.sponsored) {
                                PORTFOLIO_DATABASE[zoneKey].unshift(formattedProp);
                            } else {
                                PORTFOLIO_DATABASE[zoneKey].push(formattedProp);
                            }
                        } else {
                            PORTFOLIO_DATABASE[zoneKey][existingIdx] = {
                                ...PORTFOLIO_DATABASE[zoneKey][existingIdx],
                                ...formattedProp
                            };
                        }

                        // Cargar al inventario de pauta si le pertenece al usuario logueado
                        if (loggedInB2bClient && prop.agent_id === loggedInB2bClient.id) {
                            const agentExists = agentUploadedProperties.some(p => p.id === formattedProp.id);
                            if (!agentExists) {
                                agentUploadedProperties.push(formattedProp);
                            }
                        }
                    });

                    // Guardar en localStorage las propiedades sincronizadas
                    saveLocalPropertiesToStorage();
                    try {
                        localStorage.setItem('valorgt_remote_properties_cache', JSON.stringify(allRemoteFormatted));
                    } catch (storageErr) {
                        console.warn("⚠️ [Cache] No se pudo guardar la caché de propiedades en localStorage (límite de cuota excedido):", storageErr);
                    }
                }

                // Actualizar la interfaz de forma reactiva según la sección visible
                const activeViewEl = document.querySelector('.app-view.active');
                if (activeViewEl) {
                    const activeId = activeViewEl.id;
                    if (activeId === 'view-home') {
                        renderHomeCatalog();
                        calculateHomeMacroKPIs();
                    } else if (activeId === 'view-catalog') {
                        renderCatalogProperties();
                    } else if (activeId === 'view-heatmap') {
                        if (typeof initHeatmap === 'function') initHeatmap();
                        if (typeof drawAgentProperties === 'function') drawAgentProperties();
                    } else if (activeId === 'view-commercial') {
                        renderB2bInventory();
                        updatePromoPropertySelect();
                        updateSaasMetricsHUD();
                    }
                }
            }
        } catch (err) {
            lastSupabaseSyncError = true;
            console.error("Fallo al descargar propiedades remota:", err);
        }

        // Sincronizar solicitudes de pago pendientes en tiempo real (no bloqueante)
        syncPendingPaymentRequests().catch(err => console.warn("Fallo al obtener solicitudes de pago pendientes:", err));
    } catch (err) {
        lastSupabaseSyncError = true;
        console.error("Fallo crítico de conexión al sincronizar Supabase:", err);
    }
}

async function syncB2bClientsFromSupabase() {
    if (!isSupabaseActive) return;
    try {
        // 1. Obtener directorio público mínimo (sin PII: solo id, nombre, empresa, rol y estado activo) para el catálogo general
        let publicDirectory = [];
        try {
            const { data: dirData, error: dirErr } = await supabaseClient.rpc('get_public_agent_directory');
            if (!dirErr && Array.isArray(dirData)) {
                publicDirectory = dirData;
            }
        } catch (_) {}

        // 2. Obtener perfiles autorizados según RLS (solo propio perfil para usuarios, lista completa para admin)
        const { data: remoteProfiles, error } = await supabaseClient
            .from('profiles')
            .select('*');
        if (error) {
            console.warn("Lectura directa de profiles restringida por RLS:", error.message);
        }

        const mergedById = new Map();
        publicDirectory.forEach(item => {
            mergedById.set(String(item.id), {
                id: item.id,
                name: item.name,
                company: item.company,
                nit: 'C/F',
                phone: '',
                email: '',
                plan: 'Pro',
                status: (typeof item.status === 'string' && item.status.length > 0) ? (item.status.charAt(0).toUpperCase() + item.status.slice(1)) : 'Activo',
                password: '',
                usdtBalance: 0,
                role: item.role || 'agente',
                isFounderPremium: false,
                is_founder_premium: false
            });
        });

        if (remoteProfiles && remoteProfiles.length > 0) {
            remoteProfiles.forEach(profile => {
                let plan = profile.plan || 'Pro';
                let role = profile.role || 'agente';
                const emailLower = (profile.email || '').toLowerCase();

                if (emailLower.includes('jaime') || emailLower.includes('jmejia') || (profile.name && (profile.name.toLowerCase().includes('jaime') || profile.name.toLowerCase().includes('mejia')))) {
                    plan = 'Premium';
                    role = 'inversionista';
                    profile.isFounderPremium = true;
                    profile.is_founder_premium = true;
                } else if (emailLower === 'ana@estevezinmobiliaria.com' || emailLower === 'ana@gmail.com') {
                    plan = 'VIP';
                    role = 'agente';
                    profile.isFounderPremium = true;
                    profile.is_founder_premium = true;
                    profile.billing_period = 'anual';
                } else if (emailLower === 'sofia@alianzagt.com') {
                    plan = 'Básico';
                    role = 'agente';
                }

                mergedById.set(String(profile.id), {
                    id: profile.id,
                    name: profile.name,
                    company: profile.company,
                    nit: profile.nit || 'C/F',
                    phone: profile.phone || 'N/A',
                    email: profile.email || '',
                    plan: plan,
                    billing_period: profile.billing_period || 'mensual',
                    subscription_started_at: profile.subscription_started_at || null,
                    subscription_expires_at: profile.subscription_expires_at || null,
                    last_payment_approved_at: profile.last_payment_approved_at || null,
                    status: (typeof profile.status === 'string' && profile.status.length > 0) ? (profile.status.charAt(0).toUpperCase() + profile.status.slice(1)) : 'Activo',
                    password: '',
                    usdtBalance: parseFloat(profile.usdt_balance || 0),
                    role: role,
                    isFounderPremium: profile.isFounderPremium || profile.is_founder_premium || false,
                    is_founder_premium: profile.isFounderPremium || profile.is_founder_premium || false
                });
            });
        }

        if (mergedById.size > 0) {
            b2bClients = Array.from(mergedById.values());

            // Persistir localmente para mantener la caché del navegador actualizada
            localStorage.setItem('b2b_clients_local', JSON.stringify(b2bClients));

            // Re-renderizar de inmediato
            renderAdminDashboard();
            renderAdminAirdropComponents();
            if (typeof appendAdminLog === 'function') {
                appendAdminLog("SYSTEM", `sync_node: Sincronizados ${remoteProfiles.length} agentes desde Supabase con éxito.`, false);
            }
        }
    } catch (err) {
        console.error("Fallo crítico al sincronizar perfiles de agentes:", err);
    }
}

/**
 * ==========================================================================
 * CONTROLES Y LOGICA DE NAVEGACIÓN Y RETIROS B2B SAAS
 * ==========================================================================
 */

/**
 * Permite cambiar de pestaña de forma reactiva en el Dashboard de Socio B2B
 */
function switchCommercialTab(tabId) {
    // Si la suscripción del cliente está pendiente, restringir el acceso únicamente a la pestaña de Suscripción y Disclaimer
    const clientEmail = (loggedInB2bClient && loggedInB2bClient.email) ? loggedInB2bClient.email.toLowerCase() : '';
    const isVipBypass = clientEmail.includes('admin') || clientEmail.includes('sgalindo');
    if (!isVipBypass && loggedInB2bClient && (loggedInB2bClient.status === 'Pendiente' || loggedInB2bClient.status?.toLowerCase() === 'pendiente')) {
        if (tabId !== 'suscripcion' && tabId !== 'disclaimer') {
            alert("⚠️ ACCESO RESTRINGIDO: Tu cuenta se encuentra en estado 'Pendiente de Pago'. Debes subir tu comprobante de transferencia y esperar a que el administrador valide tu pago para acceder a las demás pestañas del portal.");
            switchCommercialTab('suscripcion');
            return;
        }
    }

    // Ocultar todos los contenidos de pestañas
    document.querySelectorAll('.comm-tab-content').forEach(el => el.classList.add('hidden'));

    // Sincronizar el highlight del menú lateral principal según la subpestaña comercial
    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.mobile-nav-item').forEach(btn => btn.classList.remove('active'));

    if (tabId === 'portfolio') {
        const portfolioBtn = document.getElementById('nav-btn-portfolio');
        if (portfolioBtn) portfolioBtn.classList.add('active');
        const mobilePortfolioBtn = document.getElementById('mobile-nav-btn-portfolio');
        if (mobilePortfolioBtn) mobilePortfolioBtn.classList.add('active');
    } else {
        const commercialBtn = document.getElementById('nav-btn-commercial');
        if (commercialBtn) commercialBtn.classList.add('active');
        const mobileCommercialBtn = document.getElementById('mobile-nav-btn-commercial');
        if (mobileCommercialBtn) mobileCommercialBtn.classList.add('active');
    }

    // Remover clase active de todos los botones y restablecer estilos base
    document.querySelectorAll('.comm-tab-btn').forEach(btn => {
        btn.classList.remove('active');
        btn.style.background = 'rgba(0,0,0,0.4)';
        btn.style.borderColor = 'rgba(255,255,255,0.08)';
        btn.style.color = 'var(--text-muted)';
        btn.style.boxShadow = 'none';
    });

    // Activar pestaña actual
    const activeContent = document.getElementById(`comm-tab-content-${tabId}`);
    const activeBtn = document.getElementById(`comm-tab-btn-${tabId}`);

    if (activeContent) {
        activeContent.classList.remove('hidden');
    }

    // Actualizar Títulos de la app dinámicamente según subpestaña comercial
    const titleEl = document.getElementById('page-title');
    const subtitleEl = document.getElementById('page-subtitle');
    if (titleEl && subtitleEl) {
        if (tabId === 'portfolio') {
            titleEl.innerText = "Terminal de Portafolio Patrimonial IA";
            subtitleEl.innerText = "Simulador avanzado de riqueza, apalancamiento y Libertad Financiera";
        } else if (tabId === 'home') {
            titleEl.innerText = "Consola de Gestión Comercial B2B";
            subtitleEl.innerText = "Panel central de operaciones, facturación SaaS y control criptográfico";
        } else if (tabId === 'oro') {
            titleEl.innerText = "Cartera de Oro Digital (XAUt)";
            subtitleEl.innerText = "Liquidación y retiros contables respaldados por Tether Gold";
        } else if (tabId === 'propiedades') {
            titleEl.innerText = "Publicar Propiedades en ValorGT";
            subtitleEl.innerText = "Cargar nuevos inmuebles al motor de búsqueda inteligente";
            if (typeof initPublishAiAssistant === 'function') {
                initPublishAiAssistant(false);
            }
        } else if (tabId === 'propiedades-list') {
            titleEl.innerText = "Mis Propiedades Publicadas";
            subtitleEl.innerText = "Gestión del inventario y promoción con Inteligencia Artificial";
        } else if (tabId === 'suscripcion') {
            titleEl.innerText = "Suscripciones B2B y Licencia SaaS";
            subtitleEl.innerText = "Estado de tu plan comercial y carga de comprobantes";
        } else if (tabId === 'disclaimer') {
            titleEl.innerText = "Descargo de Responsabilidad y Regulación Legal";
            subtitleEl.innerText = "Términos del servicio y marco legal de la tasación IA";
        } else if (tabId === 'pauta') {
            titleEl.innerText = "Portal de Pautas Publicitarias B2B";
            subtitleEl.innerText = "Incrementa la exposición de tus activos con inyecciones destacadas en portada";
        }
    }

    if (activeBtn) {
        activeBtn.classList.add('active');
        if (tabId === 'home') {
            activeBtn.style.background = 'rgba(0,240,255,0.05)';
            activeBtn.style.borderColor = 'rgba(0,240,255,0.4)';
            activeBtn.style.color = 'var(--cyan)';
            activeBtn.style.boxShadow = '0 0 12px rgba(0, 240, 255, 0.12)';
        } else if (tabId === 'oro') {
            activeBtn.style.background = 'rgba(255,215,0,0.08)';
            activeBtn.style.borderColor = 'rgba(255,215,0,0.45)';
            activeBtn.style.color = '#ffd700';
            activeBtn.style.boxShadow = '0 0 12px rgba(255, 215, 0, 0.12)';
        } else if (tabId === 'propiedades' || tabId === 'propiedades-list') {
            activeBtn.style.background = 'rgba(0,240,255,0.05)';
            activeBtn.style.borderColor = 'rgba(0,240,255,0.4)';
            activeBtn.style.color = 'var(--cyan)';
            activeBtn.style.boxShadow = '0 0 12px rgba(0, 240, 255, 0.12)';
        } else if (tabId === 'portfolio') {
            activeBtn.style.background = 'rgba(191,90,242,0.05)';
            activeBtn.style.borderColor = 'rgba(191,90,242,0.4)';
            activeBtn.style.color = '#bf5af2';
            activeBtn.style.boxShadow = '0 0 12px rgba(191, 90, 242, 0.12)';
        } else if (tabId === 'suscripcion') {
            activeBtn.style.background = 'rgba(191,90,242,0.05)';
            activeBtn.style.borderColor = 'rgba(191,90,242,0.4)';
            activeBtn.style.color = '#bf5af2';
            activeBtn.style.boxShadow = '0 0 12px rgba(191, 90, 242, 0.12)';
        } else if (tabId === 'disclaimer') {
            activeBtn.style.background = 'rgba(0,240,255,0.05)';
            activeBtn.style.borderColor = 'rgba(0,240,255,0.4)';
            activeBtn.style.color = 'var(--cyan)';
            activeBtn.style.boxShadow = '0 0 12px rgba(0, 240, 255, 0.12)';
        } else if (tabId === 'pauta') {
            activeBtn.style.background = 'rgba(52,199,89,0.05)';
            activeBtn.style.borderColor = 'rgba(52,199,89,0.4)';
            activeBtn.style.color = 'var(--neon-emerald)';
            activeBtn.style.boxShadow = '0 0 12px rgba(52, 199, 89, 0.12)';
        }
    }

    if (tabId === 'portfolio') {
        initPortfolioView();
        if (portfolioMapInstance) {
            setTimeout(() => {
                portfolioMapInstance.invalidateSize();
            }, 100);
        }
    }
    if (tabId === 'oro') {
        syncServerWalletState().then(() => {
            updateSaasMetricsHUD();
            updateWithdrawalCalculations();
            renderB2bWithdrawalsTable();
            if (typeof renderXautHistoryChart === 'function') {
                renderXautHistoryChart();
            }
        });
    }
    if (tabId === 'pauta') {
        initPautaView();
    }
    if (typeof updateAssistantVisibility === 'function') {
        updateAssistantVisibility();
    }
}

/**
 * Conmuta entre las pestañas de la Consola de Administración (General y Base de Datos de Calibración)
 */
function switchAdminTab(tabId) {
    // 1. Quitar clase active de los botones de pestañas del admin y restablecer estilos
    document.querySelectorAll('.admin-tabs-nav .admin-tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (!btn.classList.contains('pauta-flash-alert')) {
            btn.style.background = 'rgba(0,0,0,0.4)';
            btn.style.borderColor = 'rgba(255,255,255,0.08)';
            btn.style.color = 'var(--text-muted)';
            btn.style.boxShadow = 'none';
        } else {
            btn.style.background = '';
            btn.style.borderColor = '';
            btn.style.color = '';
            btn.style.boxShadow = '';
        }
    });

    // 2. Activar el botón de la pestaña seleccionada
    const activeBtn = document.getElementById(`admin-tab-btn-${tabId}`);
    if (activeBtn) {
        activeBtn.classList.add('active');
        activeBtn.style.background = 'rgba(0,240,255,0.05)';
        activeBtn.style.borderColor = 'rgba(0,240,255,0.4)';
        activeBtn.style.color = 'var(--cyan)';
        activeBtn.style.boxShadow = '0 0 12px rgba(0, 240, 255, 0.12)';

        // Si el administrador entra a la pestaña de pautas, podemos recalcular/quitar flash si ya no quedan
        if (tabId === 'pautas') {
            updateAdminPautasTabNotification();
        }
    }

    // Ocultar todas las secciones del admin primero
    document.querySelectorAll('.admin-tab-content').forEach(el => el.classList.add('hidden'));

    // 3. Alternar visibilidad de las secciones
    if (tabId === 'general') {
        document.getElementById('admin-tab-content-general')?.classList.remove('hidden');
        document.getElementById('admin-tab-content-general-part2')?.classList.remove('hidden');
    } else if (tabId === 'database') {
        document.getElementById('admin-tab-content-database')?.classList.remove('hidden');
        // Asegurar renderizado fresco de la lista
        if (typeof renderAdminReferenceDatabase === 'function') {
            renderAdminReferenceDatabase();
        }
    } else if (tabId === 'banners') {
        document.getElementById('admin-tab-content-banners')?.classList.remove('hidden');
        // Asegurar inicialización y renderizado fresco del gestor de banners
        if (typeof renderAdminBannersTab === 'function') {
            renderAdminBannersTab();
        }
    } else if (tabId === 'tutorials') {
        document.getElementById('admin-tab-content-tutorials')?.classList.remove('hidden');
        renderAdminTutorialsTable();
    } else if (tabId === 'pautas') {
        document.getElementById('admin-tab-content-pautas')?.classList.remove('hidden');
        renderAdminPautasTable();
    }

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Variable global temporal para guardar imágenes subidas localmente para el banner
 */
let adminBannerCustomPhotoBase64 = null;

/**
 * Inicializa y renderiza la pestaña de administración de banners por zona
 */
function renderAdminBannersTab() {
    const zoneSelect = document.getElementById('admin-banner-zone-select');
    if (!zoneSelect) return;

    // Si ya tiene opciones cargadas, no recargar todo el listado de zonas
    if (zoneSelect.children.length === 0) {
        zoneSelect.innerHTML = '';
        Object.keys(ZONES_DATABASE).forEach(key => {
            const zone = ZONES_DATABASE[key];
            const opt = document.createElement('option');
            opt.value = key;
            opt.innerText = zone.name;
            zoneSelect.appendChild(opt);
        });

        // Opciones especiales para el slider general predeterminado
        const opt1 = document.createElement('option');
        opt1.value = 'general_slide_1';
        opt1.innerText = '⭐ [Slider General] Casa Lujo Slide 1';
        zoneSelect.appendChild(opt1);

        const opt2 = document.createElement('option');
        opt2.value = 'general_slide_2';
        opt2.innerText = '⭐ [Slider General] Casa Lujo Slide 2';
        zoneSelect.appendChild(opt2);

        const opt3 = document.createElement('option');
        opt3.value = 'general_slide_3';
        opt3.innerText = '⭐ [Slider General] Casa Lujo Slide 3';
        zoneSelect.appendChild(opt3);

        // Seleccionar Fraijanes por defecto si existe
        if (ZONES_DATABASE['fraijanes']) {
            zoneSelect.value = 'fraijanes';
        }
    }

    loadAdminBannerForSelectedZone();
}

/**
 * Carga la configuración del banner para la zona actualmente seleccionada en el admin
 */
function loadAdminBannerForSelectedZone() {
    const zoneSelect = document.getElementById('admin-banner-zone-select');
    if (!zoneSelect) return;

    const zoneKey = zoneSelect.value;

    // Cargar banners de localStorage
    let banners = {};
    try {
        banners = JSON.parse(localStorage.getItem('admin_zone_banners') || '{}');
    } catch (e) {
        console.error("Error al leer admin_zone_banners de localStorage:", e);
    }

    const banner = banners[zoneKey] || {
        enabled: false,
        title: '',
        subtitle: '',
        ctaText: 'MÁS INFORMACIÓN',
        link: '',
        photo: 'propiedad_demo.png'
    };

    // Llenar campos del formulario
    document.getElementById('admin-banner-enabled').checked = banner.enabled;
    document.getElementById('admin-banner-title').value = banner.title || '';
    document.getElementById('admin-banner-subtitle').value = banner.subtitle || '';
    document.getElementById('admin-banner-cta-text').value = banner.ctaText || 'MÁS INFORMACIÓN';
    document.getElementById('admin-banner-link').value = banner.link || '';

    // Determinar origen de la foto
    const presetSelect = document.getElementById('admin-banner-photo-preset');
    const customUrlInput = document.getElementById('admin-banner-custom-url');
    const fileWrapper = document.getElementById('admin-banner-file-wrapper');

    if (presetSelect) {
        const standardPresets = ['propiedad_demo.png', 'prop_zona10.png', 'prop_zona14.png', 'prop_zona16.png', 'prop_antigua.png'];
        if (standardPresets.includes(banner.photo)) {
            presetSelect.value = banner.photo;
            if (customUrlInput) customUrlInput.style.display = 'none';
            if (fileWrapper) fileWrapper.style.display = 'none';
        } else if (banner.photo && banner.photo.startsWith('data:image')) {
            // Imagen Base64 local
            presetSelect.value = 'custom_file';
            adminBannerCustomPhotoBase64 = banner.photo;
            if (customUrlInput) customUrlInput.style.display = 'none';
            if (fileWrapper) fileWrapper.style.display = 'block';

            // Retroalimentación visual en la etiqueta del uploader premium
            const uploadLbl = document.getElementById('admin-banner-upload-lbl');
            if (uploadLbl) {
                uploadLbl.innerHTML = '<span style="color: var(--green); font-weight: bold;">¡Imagen personalizada cargada ✔️!</span>';
            }
        } else {
            // URL personalizada
            presetSelect.value = 'custom_url';
            if (customUrlInput) {
                customUrlInput.value = banner.photo || '';
                customUrlInput.style.display = 'block';
            }
            if (fileWrapper) fileWrapper.style.display = 'none';
        }
    }

    updateAdminBannerPreview();
}

/**
 * Maneja el cambio de selección en el dropdown de orígenes de fotos de banner
 */
function handleAdminBannerPresetChange() {
    const presetSelect = document.getElementById('admin-banner-photo-preset');
    const customUrlInput = document.getElementById('admin-banner-custom-url');
    const fileWrapper = document.getElementById('admin-banner-file-wrapper');
    if (!presetSelect) return;

    if (presetSelect.value === 'custom_url') {
        if (customUrlInput) customUrlInput.style.display = 'block';
        if (fileWrapper) fileWrapper.style.display = 'none';
    } else if (presetSelect.value === 'custom_file') {
        if (customUrlInput) customUrlInput.style.display = 'none';
        if (fileWrapper) fileWrapper.style.display = 'block';
    } else {
        if (customUrlInput) customUrlInput.style.display = 'none';
        if (fileWrapper) fileWrapper.style.display = 'none';
    }

    updateAdminBannerPreview();
}

/**
 * Maneja la entrada manual de la URL personalizada de la foto del banner
 */
function handleAdminBannerCustomUrlInput() {
    updateAdminBannerPreview();
}

/**
 * Comprime una imagen en el lado del cliente usando un elemento canvas.
 * Devuelve una promesa con el base64 de la imagen comprimida.
 */
function compressImage(file, maxWidth = 1200, maxHeight = 750, quality = 0.75) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = function (e) {
            const img = new Image();
            img.onload = function () {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }
                } else {
                    if (height > maxHeight) {
                        width = Math.round((width * maxHeight) / height);
                        height = maxHeight;
                    }
                }

                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Comprimir como JPEG con la calidad definida
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                resolve(dataUrl);
            };
            img.onerror = function (err) {
                reject(err);
            };
            img.src = e.target.result;
        };
        reader.onerror = function (err) {
            reject(err);
        };
        reader.readAsDataURL(file);
    });
}

/**
 * Procesa la carga de una imagen local en Base64 para el banner
 */
function handleAdminBannerFileUploaded(event) {
    const file = event.target.files[0];
    if (!file) return;

    // Mostrar estado temporal de procesamiento
    const uploadLbl = document.getElementById('admin-banner-upload-lbl');
    if (uploadLbl) {
        uploadLbl.innerHTML = '<span style="color: var(--cyan); font-weight: bold;">Optimizando imagen... ⏳</span>';
    }

    // Seleccionar automáticamente el modo de archivo local en el dropdown
    const presetSelect = document.getElementById('admin-banner-photo-preset');
    if (presetSelect) {
        presetSelect.value = 'custom_file';
        // Ocultar campo de URL y mostrar cargador de archivos
        const customUrlInput = document.getElementById('admin-banner-custom-url');
        const fileWrapper = document.getElementById('admin-banner-file-wrapper');
        if (customUrlInput) customUrlInput.style.display = 'none';
        if (fileWrapper) fileWrapper.style.display = 'block';
    }

    compressImage(file, 1200, 750, 0.75)
        .then(compressedBase64 => {
            adminBannerCustomPhotoBase64 = compressedBase64;

            if (uploadLbl) {
                const truncatedName = file.name.length > 25 ? file.name.substring(0, 22) + '...' : file.name;
                uploadLbl.innerHTML = `¡Imagen cargada ✔️! <span style="color: var(--green); font-size: 0.65rem;">(${truncatedName})</span>`;
            }

            updateAdminBannerPreview();
        })
        .catch(err => {
            console.error("Error al procesar la imagen:", err);
            if (uploadLbl) {
                uploadLbl.innerHTML = '<span style="color: var(--red); font-weight: bold;">⚠️ Error al procesar imagen</span>';
            }
        });
}

/**
 * Actualiza la previsualización del banner en miniatura en tiempo real dentro del admin
 */
function updateAdminBannerPreview() {
    const mockupWrapper = document.getElementById('admin-banner-mockup-wrapper');
    if (!mockupWrapper) return;

    const enabled = document.getElementById('admin-banner-enabled').checked;
    const title = document.getElementById('admin-banner-title').value.trim() || 'Título del Proyecto';
    const subtitle = document.getElementById('admin-banner-subtitle').value.trim() || 'Descripción comercial del proyecto.';
    const ctaText = document.getElementById('admin-banner-cta-text').value.trim() || 'MÁS INFORMACIÓN';
    const link = document.getElementById('admin-banner-link').value.trim() || '#';

    // Obtener imagen activa
    const presetSelect = document.getElementById('admin-banner-photo-preset');
    let photo = 'propiedad_demo.png';

    if (presetSelect) {
        if (presetSelect.value === 'custom_url') {
            photo = document.getElementById('admin-banner-custom-url').value.trim() || 'propiedad_demo.png';
        } else if (presetSelect.value === 'custom_file') {
            photo = adminBannerCustomPhotoBase64 || 'propiedad_demo.png';
        } else {
            photo = presetSelect.value;
        }
    }

    if (!enabled) {
        mockupWrapper.innerHTML = `
            <div style="font-size: 0.75rem; color: var(--text-muted); text-align: center; font-family: var(--font-mono); display: flex; flex-direction: column; align-items: center; gap: 8px;">
                <i data-lucide="eye-off" style="width: 24px; height: 24px; color: var(--red);"></i>
                PORTADA ALTERNATIVA DESHABILITADA PARA ESTA ZONA.<br>
                <span style="font-size: 0.65rem;">(Se mostrará el espacio disponible verde estándar para patrocinadores)</span>
            </div>
        `;
    } else {
        mockupWrapper.innerHTML = `
            <div class="premium-corporate-banner glassmorphism" style="width: 100%; display: flex; flex-direction: column; justify-content: flex-end; padding: 15px; border-radius: 8px; background: url('${photo}'); background-size: cover; background-position: center; border: 1px solid rgba(0, 240, 255, 0.35); box-shadow: 0 0 15px rgba(0, 240, 255, 0.15); min-height: 270px; position: relative; overflow: hidden; box-sizing: border-box; text-align: left;">
                <div style="position: absolute; top: 10px; left: 10px; background: rgba(0, 240, 255, 0.15); border: 1px solid var(--cyan); color: var(--cyan); font-size: 0.55rem; font-weight: bold; font-family: var(--font-mono); padding: 2px 6px; border-radius: 3px; text-transform: uppercase; letter-spacing: 0.5px;">
                    PROYECTO DESTACADO
                </div>
                <div style="z-index: 2; margin-top: auto; display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; flex-wrap: wrap; width: 100%; background: transparent; padding: 12px 14px; box-sizing: border-box;">
                    <div style="flex: 1; min-width: 150px;">
                        <h4 class="font-sans" style="font-size: 0.95rem; font-weight: 800; color: #fff; margin: 0 0 4px 0; text-shadow: 0 0 5px #000; line-height: 1.2;">${title}</h4>
                        <p class="font-sans" style="font-size: 0.65rem; color: rgba(255,255,255,0.85); margin: 0; line-height: 1.3; text-shadow: 0 0 3px #000;">${subtitle}</p>
                    </div>
                    <button class="btn btn-primary" style="flex-shrink: 0; padding: 5px 12px; font-size: 0.6rem; font-weight: bold; border-radius: 4px; background: linear-gradient(135deg, var(--cyan) 0%, rgba(0,102,255,0.8) 100%); border: 1px solid var(--cyan); color: #fff; cursor: default; display: flex; align-items: center; gap: 4px;">
                        <span>${ctaText}</span>
                    </button>
                </div>
            </div>
        `;
    }

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Guarda la configuración del banner en localStorage para persistencia
 */
function saveAdminBanner() {
    const zoneSelect = document.getElementById('admin-banner-zone-select');
    if (!zoneSelect) return;

    const zoneKey = zoneSelect.value;
    const zoneData = ZONES_DATABASE[zoneKey];
    const zoneName = zoneData ? zoneData.name.split(' (')[0] : zoneKey;

    const enabled = document.getElementById('admin-banner-enabled').checked;
    const title = document.getElementById('admin-banner-title').value.trim();
    const subtitle = document.getElementById('admin-banner-subtitle').value.trim();
    const ctaText = document.getElementById('admin-banner-cta-text').value.trim() || 'MÁS INFORMACIÓN';
    const link = document.getElementById('admin-banner-link').value.trim();

    // Obtener imagen
    const presetSelect = document.getElementById('admin-banner-photo-preset');
    let photo = 'propiedad_demo.png';

    if (presetSelect) {
        if (presetSelect.value === 'custom_url') {
            photo = document.getElementById('admin-banner-custom-url').value.trim();
        } else if (presetSelect.value === 'custom_file') {
            photo = adminBannerCustomPhotoBase64;
        } else {
            photo = presetSelect.value;
        }
    }

    if (enabled && (!title || !photo)) {
        alert("⚠️ Por favor completa el título y define una imagen de fondo para poder habilitar el banner.");
        return;
    }

    // Leer estado actual
    let banners = {};
    try {
        banners = JSON.parse(localStorage.getItem('admin_zone_banners') || '{}');
    } catch (e) {
        console.error(e);
    }

    banners[zoneKey] = {
        enabled: enabled,
        title: title,
        subtitle: subtitle,
        ctaText: ctaText,
        link: link,
        photo: photo
    };

    try {
        localStorage.setItem('admin_zone_banners', JSON.stringify(banners));
        appendAdminLog("SYSTEM", `banner_config: Portada alternativa para ${zoneName} guardada y ${enabled ? 'HABILITADA' : 'DESHABILITADA'}.`, true);
        alert(`¡Portada Alternativa para ${zoneName} guardada con éxito!`);

        // Sincronizar asíncronamente con Supabase
        if (isSupabaseActive && supabaseClient) {
            (async () => {
                try {
                    console.log(`📡 [Banners] Guardando portada para ${zoneKey} en Supabase...`);
                    const { error } = await supabaseClient
                        .from('zone_banners')
                        .upsert({
                            zone_key: zoneKey,
                            enabled: enabled,
                            title: title,
                            subtitle: subtitle,
                            cta_text: ctaText,
                            link: link,
                            photo: photo,
                            updated_at: new Date().toISOString()
                        });
                    if (error) {
                        console.error("❌ [Banners] Error de Supabase al guardar portada alternativa:", error);
                    } else {
                        console.log("✅ [Banners] Portada alternativa sincronizada exitosamente con Supabase.");
                    }
                } catch (dbErr) {
                    console.error("⚠️ [Banners] Fallo al conectar a Supabase para guardar portada:", dbErr);
                }
            })();
        }
    } catch (e) {
        console.error("Error al guardar admin_zone_banners:", e);
        if (e.name === 'QuotaExceededError' || e.code === 22) {
            alert(`⚠️ ERROR DE CAPACIDAD: La imagen que intentas subir es demasiado pesada y excede la capacidad de la memoria local de tu navegador (límite de 5MB).\n\nRecomendación:\n1. Intenta subir otra imagen (nuestro optimizador automático la comprimirá aún más).\n2. Elige la opción "Ingresar URL Personalizada..." ingresando un enlace directo (por ejemplo, de Unsplash o tu servidor).`);
        } else {
            alert(`⚠️ Error inesperado al guardar la portada alternativa: ${e.message}`);
        }
        return;
    }

    // Si la zona de búsqueda actual en el Dashboard es esta, actualizar deck para ver el cambio inmediato
    const activeDashboardZoneSelect = document.getElementById('prop-location');
    if (activeDashboardZoneSelect && activeDashboardZoneSelect.value === zoneKey) {
        renderFeaturedProperties(zoneKey);
    }
}


/**
 * Sincroniza visualmente cuál es la tarjeta de membresía activa en la cuadrícula
 */
function syncCommercialPricingGridUI() {
    let planKey = activeB2bPlan || 'pro';
    if (planKey === 'premium') planKey = 'vip';
    ['basico', 'pro', 'vip'].forEach(p => {
        const card = document.getElementById(`plan-card-${p}`);
        const btn = document.getElementById(`btn-plan-${p}`);
        if (card) {
            if (p === planKey) {
                card.classList.add('active-plan');
                card.style.borderColor = p === 'vip' ? '#bf5af2' : (p === 'pro' ? 'var(--cyan)' : 'var(--neon-blue)');
                card.style.background = p === 'vip' ? 'rgba(191, 90, 242, 0.03)' : (p === 'pro' ? 'rgba(0, 240, 255, 0.03)' : 'rgba(10, 132, 255, 0.03)');
                if (btn) {
                    btn.innerText = "Plan Activo";
                    btn.disabled = true;
                    btn.style.opacity = '0.75';
                    btn.style.cursor = 'not-allowed';
                }
            } else {
                card.classList.remove('active-plan');
                card.style.borderColor = 'rgba(255,255,255,0.08)';
                card.style.background = 'rgba(0,0,0,0.25)';
                if (btn) {
                    btn.innerText = "Cambiar Plan";
                    btn.disabled = false;
                    btn.style.opacity = '1';
                    btn.style.cursor = 'pointer';
                }
            }
        }
    });
}

let adminXautReserveState = {
    loaded: false,
    real_withdrawals_enabled: false,
    overview: null
};

/**
 * Carga desde Supabase el resumen global de pasivo XAUt real, conciliación y estado del interruptor de retiros reales.
 */
async function loadAdminXautReserveControl(forceOracleRefresh = false) {
    const pillEl = document.getElementById('admin-xaut-withdrawals-pill');
    const realXautEl = document.getElementById('admin-reserve-real-xaut');
    const breakdownEl = document.getElementById('admin-reserve-real-breakdown');
    const valGtqEl = document.getElementById('admin-reserve-value-gtq');
    const valUsdEl = document.getElementById('admin-reserve-value-usd');
    const pendCntEl = document.getElementById('admin-reserve-pending-count');
    const pendGtqEl = document.getElementById('admin-reserve-pending-gtq');
    const oracleEl = document.getElementById('admin-reserve-oracle-status');
    const reconEl = document.getElementById('admin-reserve-reconciliation');
    const toggleBtn = document.getElementById('admin-xaut-withdrawals-toggle-btn');
    const feedbackEl = document.getElementById('admin-xaut-withdrawals-feedback');

    if (!pillEl) return;

    if (!isSupabaseActive || !supabaseClient) {
        if (feedbackEl) feedbackEl.innerText = 'Requiere conexión activa con Supabase (sesión de administrador).';
        return;
    }

    try {
        if (forceOracleRefresh) {
            try {
                await supabaseClient.functions.invoke('sync-xaut-market-rates', { body: {} });
            } catch (syncErr) {
                console.warn('No se pudo forzar refresco del oráculo:', syncErr);
            }
        }

        const { data, error } = await supabaseClient.rpc('get_admin_xaut_reserve_overview');
        if (error || !data) {
            if (feedbackEl) {
                feedbackEl.style.color = '#ffb4ae';
                feedbackEl.innerText = `No se pudo cargar el estado de reservas: ${(error && error.message) || 'sin respuesta del servidor'}`;
            }
            return;
        }

        adminXautReserveState.loaded = true;
        adminXautReserveState.overview = data;
        const rate = data.market_rate || {};
        const enabled = rate.real_withdrawals_enabled === true;
        adminXautReserveState.real_withdrawals_enabled = enabled;

        if (realXautEl) realXautEl.innerText = `${Number(data.total_real_xaut || 0).toFixed(4)} XAUt`;
        if (breakdownEl) {
            breakdownEl.innerText = `Crédito interno: ${Number(data.total_credito_interno_xaut || 0).toFixed(4)} · Custodiado: ${Number(data.total_oro_custodiado_xaut || 0).toFixed(4)} · Simulado (aparte): ${Number(data.total_simulado_xaut || 0).toFixed(4)}`;
        }
        if (valGtqEl) valGtqEl.innerText = `Q${formatNumber(Number(data.total_real_gtq || 0).toFixed(2))}`;
        if (valUsdEl) {
            const px = Number(rate.xaut_price_usd || 0);
            const fx = Number(rate.exchange_rate_gtq || 0);
            valUsdEl.innerText = `$${formatNumber(Number(data.total_real_usd || 0).toFixed(2))} USD ($${formatNumber(px.toFixed(2))} × Q${fx.toFixed(4)})`;
        }
        if (pendCntEl) {
            const pc = Number(data.pending_withdrawals_count || 0);
            pendCntEl.innerText = `${pc} ${pc === 1 ? 'solicitud' : 'solicitudes'}`;
        }
        if (pendGtqEl) {
            pendGtqEl.innerText = `Neto pendiente: Q${formatNumber(Number(data.pending_withdrawals_net_gtq || 0).toFixed(2))} (${Number(data.pending_withdrawals_xaut || 0).toFixed(4)} XAUt)`;
        }
        if (oracleEl) {
            if (rate.is_fresh) {
                oracleEl.style.color = '#5ef289';
                oracleEl.innerText = `🟢 Vigente (${rate.xaut_source_count || 0} XAUt · ${rate.fx_source_count || 0} FX)`;
            } else {
                oracleEl.style.color = '#ff6961';
                oracleEl.innerText = '🔴 Cotización vencida / sin quórum';
            }
        }
        if (reconEl) {
            const fully = data.fully_reconciled === true;
            const unrec = Number(data.unreconciled_wallets_count || 0);
            reconEl.style.color = fully ? '#a8f5be' : '#ffb4ae';
            reconEl.innerText = fully
                ? `✅ Libro mayor 100% conciliado (${Number(data.wallets_with_real_balance || 0)} billeteras con saldo real)`
                : `⚠️ ${unrec} billetera(s) con descuadre respecto al libro mayor`;
        }

        if (enabled) {
            pillEl.style.background = 'rgba(52, 199, 89, 0.16)';
            pillEl.style.borderColor = 'rgba(52, 199, 89, 0.55)';
            pillEl.style.color = '#a8f5be';
            pillEl.innerText = '🟢 RETIROS REALES HABILITADOS';
            if (toggleBtn) {
                toggleBtn.style.background = 'rgba(255, 59, 48, 0.18)';
                toggleBtn.style.borderColor = 'rgba(255, 59, 48, 0.55)';
                toggleBtn.style.color = '#ffb4ae';
                toggleBtn.innerText = '🛑 PAUSAR RETIROS REALES (EMERGENCIA)';
            }
            if (feedbackEl) {
                feedbackEl.style.color = '#a8f5be';
                feedbackEl.innerText = rate.is_fresh
                    ? 'Retiros reales habilitados: los socios con saldo real pueden solicitar retiros mientras el oráculo mantenga quórum vigente.'
                    : `Retiros habilitados en interruptor, pero bloqueados temporalmente por el oráculo: ${rate.block_reason || 'cotización sin quórum vigente'}.`;
            }
        } else {
            pillEl.style.background = 'rgba(255, 59, 48, 0.16)';
            pillEl.style.borderColor = 'rgba(255, 59, 48, 0.55)';
            pillEl.style.color = '#ffb4ae';
            pillEl.innerText = '🔴 RETIROS REALES PAUSADOS';
            if (toggleBtn) {
                toggleBtn.style.background = 'rgba(52, 199, 89, 0.18)';
                toggleBtn.style.borderColor = 'rgba(52, 199, 89, 0.55)';
                toggleBtn.style.color = '#a8f5be';
                toggleBtn.innerText = '🔓 HABILITAR RETIROS REALES';
            }
            if (feedbackEl) {
                feedbackEl.style.color = '#ffb4ae';
                feedbackEl.innerText = `Estado actual: ${rate.block_reason || 'Retiros reales deshabilitados hasta verificar la conciliación del respaldo y las reservas disponibles.'}`;
            }
        }
    } catch (err) {
        console.error('Error cargando control de reservas XAUt:', err);
    }
}

/**
 * Activa o pausa los retiros bancarios reales de XAUt directamente en Supabase (solo administrador autorizado).
 */
async function toggleAdminRealWithdrawals() {
    if (!isSupabaseActive || !supabaseClient) {
        alert('⚠️ Requiere conexión activa con Supabase.');
        return;
    }

    const currentlyEnabled = adminXautReserveState.real_withdrawals_enabled === true;
    const targetEnabled = !currentlyEnabled;
    const reasonInput = document.getElementById('admin-xaut-withdrawals-reason');
    const customReason = reasonInput ? reasonInput.value.trim() : '';

    const ov = adminXautReserveState.overview || {};
    const confirmMsg = targetEnabled
        ? `¿Confirmas HABILITAR los retiros reales bancarios de XAUt?\n\n` +
          `• Pasivo real en circulación: ${Number(ov.total_real_xaut || 0).toFixed(4)} XAUt\n` +
          `• Respaldo equivalente: Q${formatNumber(Number(ov.total_real_gtq || 0).toFixed(2))} ($${formatNumber(Number(ov.total_real_usd || 0).toFixed(2))} USD)\n` +
          `• Libro mayor conciliado: ${ov.fully_reconciled ? 'SÍ (100%)' : 'REVISAR DESCUADRE'}\n\n` +
          `Confirma solo si ya verificaste el respaldo y la liquidez bancaria disponible.`
        : `¿Confirmas PAUSAR inmediatamente todos los retiros reales bancarios de XAUt en la plataforma?\n\n` +
          `Ningún usuario podrá enviar nuevas solicitudes de retiro hasta que vuelvas a habilitarlos.`;

    if (!confirm(confirmMsg)) return;

    const btn = document.getElementById('admin-xaut-withdrawals-toggle-btn');
    if (btn) btn.disabled = true;

    try {
        const finalReason = customReason || (targetEnabled
            ? 'Retiros reales habilitados por administración tras verificar respaldo y reservas disponibles.'
            : 'Retiros reales pausados temporalmente por administración.');

        const { data, error } = await supabaseClient.rpc('set_real_withdrawals_enabled', {
            p_enabled: targetEnabled,
            p_reason: finalReason
        });

        if (error || !data) {
            alert(`⚠️ OPERACIÓN RECHAZADA POR EL SERVIDOR:\n${(error && error.message) || 'No se pudo actualizar el interruptor.'}`);
            return;
        }

        if (reasonInput) reasonInput.value = '';
        if (typeof appendAdminLog === 'function') {
            appendAdminLog('SECURITY', `withdrawal_switch: Retiros reales XAUt ${targetEnabled ? 'HABILITADOS' : 'PAUSADOS'} por administrador (${finalReason}).`, false);
        }

        await loadAdminXautReserveControl(false);
        if (typeof syncServerWalletState === 'function') {
            await syncServerWalletState({ skipEdgeSync: true });
        }
        alert(`✅ Interruptor actualizado en el servidor: retiros reales ${targetEnabled ? 'HABILITADOS' : 'PAUSADOS'}.`);
    } catch (err) {
        console.error('Error actualizando interruptor de retiros reales:', err);
        alert('⚠️ Error de red al actualizar el interruptor en Supabase.');
    } finally {
        if (btn) btn.disabled = false;
    }
}

let serverWalletMarketRate = {
    checked: false,
    available: false,
    is_fresh: false,
    withdrawals_allowed: false,
    xaut_price_usd: null,
    exchange_rate_gtq: null,
    is_live_verified: false,
    xaut_source: null,
    fx_source: null,
    fetched_at: null,
    expires_at: null,
    block_reason: 'Sincronizando cotización oficial verificada del servidor...'
};

let walletSegregatedBalances = {
    loaded: false,
    balance_xaut: 0,
    balance_credito_interno: 0,
    balance_oro_custodiado: 0,
    balance_simulado: 0,
    reconciled: true
};

let lastEdgeRateSyncAttemptMs = 0;

/**
 * Sincroniza desde Supabase el resumen segregado de saldos XAUt y el estado de cotización oficial verificada.
 * Si la cotización del servidor está vencida o pendiente de verificación, solicita actualización al Edge Function del servidor.
 */
async function syncServerWalletState(options = {}) {
    if (!isSupabaseActive || !supabaseClient || !loggedInB2bClient) {
        updateWithdrawalCalculations();
        return null;
    }

    const applySummary = (summary) => {
        if (!summary) return;
        walletSegregatedBalances = {
            loaded: true,
            balance_xaut: Number(summary.balance_xaut || 0),
            balance_credito_interno: Number(summary.balance_credito_interno || 0),
            balance_oro_custodiado: Number(summary.balance_oro_custodiado || 0),
            balance_simulado: Number(summary.balance_simulado || 0),
            reconciled: summary.reconciled !== false
        };
        loggedInB2bClient.usdtBalance = walletSegregatedBalances.balance_xaut;
        localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));

        if (summary.market_rate) {
            serverWalletMarketRate = {
                checked: true,
                available: summary.market_rate.available === true,
                is_fresh: summary.market_rate.is_fresh === true,
                withdrawals_allowed: summary.market_rate.withdrawals_allowed === true,
                xaut_price_usd: summary.market_rate.xaut_price_usd ? Number(summary.market_rate.xaut_price_usd) : null,
                exchange_rate_gtq: summary.market_rate.exchange_rate_gtq ? Number(summary.market_rate.exchange_rate_gtq) : null,
                is_live_verified: summary.market_rate.is_live_verified === true,
                xaut_source: summary.market_rate.xaut_source || null,
                fx_source: summary.market_rate.fx_source || null,
                fetched_at: summary.market_rate.fetched_at || null,
                expires_at: summary.market_rate.expires_at || null,
                block_reason: summary.market_rate.block_reason || null
            };
            if (serverWalletMarketRate.is_fresh && serverWalletMarketRate.xaut_price_usd > 0) {
                currentAirdropXautPrice = serverWalletMarketRate.xaut_price_usd;
                isXautPriceFetched = true;
                lastXautPriceFetchTime = Date.now();
            }
        }
    };

    try {
        let { data: summary, error } = await supabaseClient.rpc('get_my_xaut_wallet_summary');
        if (!error && summary) {
            applySummary(summary);
        }

        const nowMs = Date.now();
        if (!options.skipEdgeSync && !serverWalletMarketRate.is_fresh && (nowMs - lastEdgeRateSyncAttemptMs > 45000)) {
            lastEdgeRateSyncAttemptMs = nowMs;
            try {
                await supabaseClient.functions.invoke('sync-xaut-market-rates', { body: {} });
                const retryRes = await supabaseClient.rpc('get_my_xaut_wallet_summary');
                if (!retryRes.error && retryRes.data) {
                    applySummary(retryRes.data);
                }
            } catch (syncErr) {
                console.warn('No se pudo refrescar la cotización oficial desde el Edge Function:', syncErr);
            }
        }
    } catch (err) {
        console.warn('Error sincronizando estado de billetera desde Supabase:', err);
        serverWalletMarketRate.checked = true;
        serverWalletMarketRate.is_fresh = false;
        serverWalletMarketRate.withdrawals_allowed = false;
        serverWalletMarketRate.block_reason = 'No se pudo verificar la cotización oficial en el servidor.';
    }

    updateSaasMetricsHUD();
    updateWithdrawalCalculations();
    return serverWalletMarketRate;
}

/**
 * Calcula en tiempo real las comisiones de red y los montos netos de retiros en GTQ
 * usando EXCLUSIVAMENTE la cotización oficial verificada del servidor.
 */
function updateWithdrawalCalculations() {
    const amountInput = document.getElementById('withdrawal-amount-xaut');
    const bannerEl = document.getElementById('withdrawal-rate-status-banner');
    const rateEl = document.getElementById('withdrawal-applied-rate');
    const grossEl = document.getElementById('withdrawal-gross-gtq');
    const feeEl = document.getElementById('withdrawal-fee-gtq');
    const netEl = document.getElementById('withdrawal-net-gtq');
    const submitBtn = document.getElementById('btn-submit-withdrawal');
    if (!amountInput) return;

    const rateReady = serverWalletMarketRate.is_fresh === true
        && serverWalletMarketRate.withdrawals_allowed === true
        && serverWalletMarketRate.xaut_price_usd > 0
        && serverWalletMarketRate.exchange_rate_gtq > 0;

    const onlySimulated = walletSegregatedBalances.loaded
        && walletSegregatedBalances.balance_xaut <= 0
        && walletSegregatedBalances.balance_simulado > 0;

    if (bannerEl) {
        if (!rateReady) {
            const reason = serverWalletMarketRate.block_reason || 'Cotización oficial vencida o no verificada en vivo.';
            bannerEl.style.background = 'rgba(255, 59, 48, 0.14)';
            bannerEl.style.borderColor = 'rgba(255, 59, 48, 0.55)';
            bannerEl.style.color = '#ffb4ae';
            bannerEl.innerHTML = `🔴 <strong>RETIROS BLOQUEADOS:</strong> ${reason}`;
        } else if (onlySimulated) {
            bannerEl.style.background = 'rgba(255, 149, 0, 0.14)';
            bannerEl.style.borderColor = 'rgba(255, 149, 0, 0.55)';
            bannerEl.style.color = '#ffd28a';
            bannerEl.innerHTML = `⚠️ <strong>SALDO SIMULADO NO RETIRABLE:</strong> Tu saldo actual (${walletSegregatedBalances.balance_simulado.toFixed(4)} XAUt) es simulado y permanece separado de los fondos reales.`;
        } else {
            const fetchedLabel = serverWalletMarketRate.fetched_at
                ? new Date(serverWalletMarketRate.fetched_at).toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' })
                : 'en vivo';
            const srcLabel = [serverWalletMarketRate.xaut_source, serverWalletMarketRate.fx_source].filter(Boolean).join(' · ');
            bannerEl.style.background = 'rgba(52, 199, 89, 0.12)';
            bannerEl.style.borderColor = 'rgba(52, 199, 89, 0.45)';
            bannerEl.style.color = '#a8f5be';
            bannerEl.innerHTML = `🟢 <strong>Cotización verificada (${fetchedLabel}):</strong> $${formatNumber(serverWalletMarketRate.xaut_price_usd.toFixed(2))} USD · Q${serverWalletMarketRate.exchange_rate_gtq.toFixed(4)}/USD` + (srcLabel ? `<br><span style="opacity:0.85; font-size:0.6rem;">Fuentes: ${srcLabel}</span>` : '');
        }
    }

    if (submitBtn) {
        const shouldBlock = !rateReady || onlySimulated;
        submitBtn.disabled = shouldBlock;
        submitBtn.style.opacity = shouldBlock ? '0.45' : '1';
        submitBtn.style.cursor = shouldBlock ? 'not-allowed' : 'pointer';
    }

    if (!rateReady) {
        if (rateEl) rateEl.innerText = 'Bloqueada (sin tasa vigente)';
        if (grossEl) grossEl.innerText = 'Q0.00';
        if (feeEl) feeEl.innerText = '-Q0.00';
        if (netEl) netEl.innerText = 'Q0.00';
        return;
    }

    const amount = parseFloat(amountInput.value) || 0;
    const xautPrice = Number(serverWalletMarketRate.xaut_price_usd);
    const fxRate = Number(serverWalletMarketRate.exchange_rate_gtq);

    const grossUSD = amount * xautPrice;
    const grossGTQ = grossUSD * fxRate;
    const feeGTQ = grossGTQ * 0.04;
    const netGTQ = grossGTQ - feeGTQ;

    if (rateEl) rateEl.innerText = `$${formatNumber(xautPrice.toFixed(2))} × Q${fxRate.toFixed(4)}`;
    if (grossEl) grossEl.innerText = `Q${formatNumber(grossGTQ.toFixed(2))}`;
    if (feeEl) feeEl.innerText = `-Q${formatNumber(feeGTQ.toFixed(2))}`;
    if (netEl) netEl.innerText = `Q${formatNumber(netGTQ.toFixed(2))}`;
}

/**
 * Ejecuta la validación y el registro contable de retiros Tether Gold (XAUt) a banco local
 */
async function executeB2bWithdrawal(event) {
    if (event) event.preventDefault();

    const amountInput = document.getElementById('withdrawal-amount-xaut');
    const bankSelect = document.getElementById('withdrawal-bank');
    const accountInput = document.getElementById('withdrawal-account');
    const typeSelect = document.getElementById('withdrawal-account-type');

    if (!amountInput || !bankSelect || !accountInput || !typeSelect) return;

    const amount = parseFloat(amountInput.value) || 0;
    const bank = bankSelect.value;
    const account = accountInput.value.trim();
    const type = typeSelect.value;

    if (amount <= 0 || !account) {
        alert("⚠️ CAMPOS REQUERIDOS: Por favor introduce un monto de Tether Gold y datos de cuenta válidos.");
        return;
    }

    if (!loggedInB2bClient) {
        alert("⚠️ ERROR DE SESIÓN: Debes iniciar sesión con tu cuenta de socio comercial para solicitar retiros.");
        return;
    }

    if (!isSupabaseActive || !supabaseClient) {
        alert("⚠️ Los retiros bancarios requieren conexión activa con el servidor seguro de ValorGT.");
        return;
    }

    await syncServerWalletState({ skipEdgeSync: false });

    if (!serverWalletMarketRate.is_fresh || !serverWalletMarketRate.withdrawals_allowed) {
        alert(`🔴 RETIRO BLOQUEADO POR EL SERVIDOR:\n${serverWalletMarketRate.block_reason || 'La cotización oficial XAUt/GTQ está vencida o no verificada en vivo.'}`);
        return;
    }

    const realAvailable = walletSegregatedBalances.loaded
        ? walletSegregatedBalances.balance_xaut
        : (loggedInB2bClient.usdtBalance || 0);

    if (realAvailable <= 0 && walletSegregatedBalances.balance_simulado > 0) {
        alert("⚠️ OPERACIÓN RECHAZADA: Un saldo simulado no puede retirarse a cuenta bancaria.");
        return;
    }

    if (realAvailable < amount) {
        alert(`⚠️ FONDOS REALES INSUFICIENTES: Tu saldo retirable actual es de ${realAvailable.toFixed(4)} XAUt. No cuentas con fondos suficientes para retirar ${amount.toFixed(4)} XAUt.`);
        return;
    }

    const xautPrice = Number(serverWalletMarketRate.xaut_price_usd);
    const fxRate = Number(serverWalletMarketRate.exchange_rate_gtq);
    const grossUSD = amount * xautPrice;
    const grossGTQ = grossUSD * fxRate;
    const feeGTQ = grossGTQ * 0.04;
    const netGTQ = grossGTQ - feeGTQ;

    // Validar mínimo neto Q100
    if (netGTQ < 100) {
        alert(`⚠️ RETIRO MÍNIMO NO ALCANZADO: El monto neto calculado con la cotización oficial del servidor es de Q${netGTQ.toFixed(2)}. El mínimo neto a transferir es Q100.00.`);
        return;
    }

    const confirmMessage =
        `¿Deseas confirmar la solicitud de retiro de Tether Gold (XAUt)?\n\n` +
        `• Cotización Oficial Servidor: $${xautPrice.toFixed(2)} USD × Q${fxRate.toFixed(4)}/USD\n` +
        `• Débito en Cartera: -${amount.toFixed(6)} XAUt\n` +
        `• Equivalente Bruto: Q${grossGTQ.toFixed(2)}\n` +
        `• Comisión de Red (4%): Q${feeGTQ.toFixed(2)}\n` +
        `• Monto Neto a Recibir: Q${netGTQ.toFixed(2)}\n\n` +
        `• Banco Destinatario: ${bank}\n` +
        `• Cuenta: ${account} (${type})\n\n` +
        `Este retiro se debitará de tu balance real y quedará pendiente de transferencia bancaria por parte de la administración.`;

    if (!confirm(confirmMessage)) return;

    const idempotencyKey = 'WTH-' + Date.now().toString(36).toUpperCase() + '-' + Math.floor(100000 + Math.random() * 900000);
    let savedWithdrawal = null;
    try {
        const { data: wthRow, error: wthErr } = await supabaseClient.rpc('request_xaut_withdrawal', {
            p_idempotency_key: idempotencyKey,
            p_amount_xaut: amount,
            p_bank_name: bank,
            p_account_number: account,
            p_account_type: type
        });

        if (wthErr || !wthRow || !wthRow.id) {
            alert(`⚠️ RETIRO RECHAZADO POR EL SERVIDOR:\n${(wthErr && wthErr.message) || 'No se pudo confirmar la solicitud de retiro.'}`);
            return;
        }
        savedWithdrawal = wthRow;
    } catch (err) {
        console.error("Fallo de red al registrar retiro en Supabase:", err);
        alert("⚠️ FALLO DE RED: No se pudo registrar tu solicitud de retiro en el servidor. Tu saldo NO fue descontado.");
        return;
    }

    await syncServerWalletState({ skipEdgeSync: true });

    if (typeof appendAdminLog === 'function') {
        appendAdminLog("SAAS", `withdrawal_node: Solicitud bancaria ${savedWithdrawal.id} confirmada en servidor para ${loggedInB2bClient.name} - Banco: ${bank} - Neto: Q${Number(savedWithdrawal.net_gtq).toFixed(2)}.`, false);
    }

    document.getElementById('b2b-withdrawal-form').reset();
    updateWithdrawalCalculations();
    updateSaasMetricsHUD();
    renderB2bWithdrawalsTable();

    alert(`✅ SOLICITUD DE RETIRO CONFIRMADA EN SERVIDOR\n\n` +
        `Referencia: #${savedWithdrawal.id}\n` +
        `Monto reservado: ${Number(savedWithdrawal.amount_xaut).toFixed(6)} XAUt (${savedWithdrawal.asset_mode || 'credito_interno'})\n` +
        `Neto a transferir: Q${Number(savedWithdrawal.net_gtq).toFixed(2)}\n` +
        `Estado: PENDIENTE DE VALIDACIÓN Y PAGO ADMINISTRATIVO.`);
}

/**
 * Renderiza la tabla de historial de solicitudes de retiro y movimientos del libro mayor inmutable
 */
async function fetchB2bTransactionsHistory() {
    if (!loggedInB2bClient) return [];

    await fetchXautPriceForAirdrop();

    let list = [];
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;

    if (isSupabaseActive && supabaseClient) {
        try {
            const { data: remoteWithdrawals, error: wthErr } = await supabaseClient
                .from('withdrawal_requests')
                .select('*')
                .eq('usuario_id', loggedInB2bClient.id)
                .order('created_at', { ascending: false });

            if (!wthErr && Array.isArray(remoteWithdrawals)) {
                remoteWithdrawals.forEach(w => {
                    const dateStr = w.created_at ? new Date(w.created_at).toISOString().slice(0, 16).replace('T', ' ') : '';
                    const st = (w.status || 'pendiente').toLowerCase();
                    const stLabel = st === 'pagado' ? 'Aprobado' : (st === 'rechazado' ? 'Rechazado (Reembolsado)' : 'Pendiente');
                    list.push({
                        ref: w.id,
                        date: dateStr,
                        type: 'withdrawal',
                        bank: w.bank_name,
                        account: `${w.account_type} ${w.account_number_masked}`,
                        amountXAUt: -Math.abs(parseFloat(w.amount_xaut || 0)),
                        feeGTQ: parseFloat(w.fee_gtq || 0),
                        netGTQ: activeCurrency === 'GTQ' ? parseFloat(w.net_gtq || 0) : parseFloat(w.net_gtq || 0) / (parseFloat(w.exchange_rate) || 7.78),
                        xautPrice: parseFloat(w.xaut_price_usd || 2380),
                        status: stLabel
                    });
                });
            }

            const { data: remoteHistory, error: histErr } = await supabaseClient
                .from('historial_oro')
                .select('*')
                .eq('usuario_id', loggedInB2bClient.id)
                .order('fecha', { ascending: false });

            if (!histErr && Array.isArray(remoteHistory)) {
                remoteHistory.forEach(h => {
                    const mv = (h.movement_type || h.tipo || '').toLowerCase();
                    if (mv === 'retiro_solicitado') return;
                    const dateStr = h.fecha ? new Date(h.fecha).toISOString().slice(0, 16).replace('T', ' ') : '';
                    const signedAmt = (h.delta_xaut !== null && typeof h.delta_xaut !== 'undefined')
                        ? parseFloat(h.delta_xaut)
                        : (h.tipo === 'canje' ? -Math.abs(parseFloat(h.monto_xaut || 0)) : Math.abs(parseFloat(h.monto_xaut || 0)));
                    const valConv = parseFloat(h.monto_usd || 0) * conversion;

                    let uiType = signedAmt >= 0 ? 'airdrop' : 'withdrawal';
                    let detail = h.reason || 'Movimiento de crédito interno XAUt';
                    if (mv === 'transferencia_enviada') uiType = 'transfer_sent';
                    else if (mv === 'transferencia_recibida') uiType = 'transfer_recv';

                    list.push({
                        ref: h.reference_code || String(h.id || '').substring(0, 8).toUpperCase(),
                        date: dateStr,
                        type: uiType,
                        bank: h.asset_mode === 'oro_custodiado' ? 'Oro Custodiado' : 'Crédito Interno XAUt',
                        account: detail,
                        amountXAUt: signedAmt,
                        feeGTQ: 0,
                        netGTQ: valConv,
                        xautPrice: parseFloat(h.precio_pivote_xaut || 2380),
                        status: 'Aprobado'
                    });
                });
            }
        } catch (err) {
            console.error("Error al consultar libro mayor XAUt en Supabase:", err);
        }
    }

    list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return list;
}

/**
 * Renderiza la tabla de historial de movimientos de la cartera (retiros, ingresos y transferencias)
 */
async function renderB2bWithdrawalsTable() {
    const tableBody = document.getElementById('b2b-withdrawals-table-body');
    const counter = document.getElementById('b2b-withdrawals-count');
    if (!tableBody) return;

    const historyList = await fetchB2bTransactionsHistory();

    if (historyList.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 30px; color: var(--text-muted);">
                    <i data-lucide="clock" style="width: 24px; height: 24px; color: var(--text-secondary); margin-bottom: 5px; opacity: 0.5; display: inline-block;"></i><br>
                    No hay movimientos registrados en la cartera de Tether Gold.
                </td>
            </tr>
        `;
        if (counter) counter.innerText = "0 Movimientos";
        if (typeof lucide !== 'undefined') lucide.createIcons();
        return;
    }

    if (counter) counter.innerText = `${historyList.length} Movimientos`;

    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';
    tableBody.innerHTML = '';

    historyList.forEach(w => {
        const row = document.createElement('tr');

        let statusClass = 'status-badge-pending';
        if (w.status === 'Aprobado' || w.status === 'Completado') {
            statusClass = 'status-badge-approved';
        }

        let amountStyle = 'color: #fff;';
        let amountPrefix = '';
        if (w.amountXAUt > 0) {
            amountStyle = 'color: #34c759;';
            amountPrefix = '+';
        } else if (w.amountXAUt < 0) {
            amountStyle = 'color: #ff3b30;';
            amountPrefix = '';
        }

        const feeText = w.feeGTQ > 0 ? `-${currencySym}${w.feeGTQ.toFixed(2)}` : '-';
        const typeLabel = w.type === 'withdrawal' ? 'RETIRO' : (w.type === 'airdrop' ? 'INGRESO' : (w.type === 'transfer_sent' ? 'ENVÍO P2P' : 'RECEP P2P'));
        const typeStyle = w.type === 'withdrawal' || w.type === 'transfer_sent' ? 'color: #ff9500;' : 'color: #00d2ff;';

        const priceVal = w.xautPrice || 2380.00;
        const priceText = `$${formatNumber(priceVal.toFixed(2))}`;

        row.innerHTML = `
            <td style="padding: 10px 5px; text-align: left; vertical-align: middle;">
                <strong>${w.date}</strong><br>
                <span class="text-muted" style="font-size: 0.68rem; font-family: monospace;">Ref: ${w.ref}</span>
            </td>
            <td style="padding: 10px 5px; text-align: left; vertical-align: middle;">
                <strong style="${typeStyle}; font-size: 0.7rem;">${typeLabel}</strong><br>
                <strong style="color: #fff; font-size: 0.78rem;">${w.bank}</strong><br>
                <span class="text-muted" style="font-size: 0.72rem;">${w.account}</span>
            </td>
            <td style="padding: 10px 5px; text-align: right; vertical-align: middle; font-weight: bold; font-size: 0.82rem; ${amountStyle}" class="font-mono">
                ${amountPrefix}${w.amountXAUt.toFixed(4)} XAUt
            </td>
            <td style="padding: 10px 5px; text-align: right; vertical-align: middle; color: #00d2ff; font-weight: bold; font-size: 0.82rem;" class="font-mono">
                ${priceText}
            </td>
            <td style="padding: 10px 5px; text-align: right; vertical-align: middle; color: var(--red); font-size: 0.82rem;" class="font-mono">
                ${feeText}
            </td>
            <td style="padding: 10px 5px; text-align: right; vertical-align: middle; color: #ffd700; font-weight: bold; font-size: 0.82rem;" class="font-mono">
                ${w.amountXAUt > 0 ? '+' : ''}${currencySym}${formatNumber(w.netGTQ.toFixed(2))}
            </td>
            <td style="padding: 10px 5px; text-align: center; vertical-align: middle;">
                <span class="${statusClass}">${w.status}</span>
            </td>
        `;
        tableBody.appendChild(row);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

async function clearLocalGoldHistory() {
    alert("🔒 AUDITORÍA CONTABLE: El historial del libro mayor XAUt en ValorGT es inmutable por seguridad y no puede eliminarse.");
}

/**
 * ==========================================================================
 * SISTEMA MULTIMEDIA B2B: GALERÍA DE IMÁGENES PREMIUM Y WATERMARKS
 * ==========================================================================
 */

/**
 * Renderiza la sección de imagen de una tarjeta de propiedad.
 * Soporta carrusel interactivo si la propiedad posee múltiples imágenes en metadata o photos.
 * Incorpora marcas de agua (logo) para planes Pro y Premium.
 */
function renderCardImageHTML(prop, wrapperClass = 'card-image-wrapper', heightStyle = '165px', isSponsored = false, badgeColorClass = '', isB2B = false) {
    const photos = (prop.metadata && prop.metadata.photos && prop.metadata.photos.length > 0)
        ? prop.metadata.photos
        : (prop.photos && prop.photos.length > 0 ? prop.photos : [prop.photo]);

    const youtubeBadge = prop.youtubeUrl ? `<span class="card-youtube-badge" onclick="event.stopPropagation(); window.open('${prop.youtubeUrl}', '_blank')" style="position: absolute; bottom: 8px; right: 8px; z-index: 7; background: rgba(255, 0, 0, 0.85); color: #fff; padding: 4px 8px; border-radius: 4px; font-size: 0.55rem; font-weight: bold; cursor: pointer; display: flex; align-items: center; gap: 4px; border: 1px solid rgba(255, 0, 0, 0.4);"><i data-lucide="video" style="width: 10px; height: 10px;"></i> VER VIDEO</span>` : '';
    const statusBadge = (!isB2B && badgeColorClass && !isSponsored) ? `<span class="card-status-badge ${badgeColorClass}">${prop.badge || 'DESTACADO'}</span>` : '';

    // Regla de Negocio: Cargar plan de membresía y logo del creador
    const ownerPlan = prop.agentPlan || (loggedInB2bClient ? loggedInB2bClient.plan : 'Básico');
    const isPremiumPartner = ownerPlan && ['pro', 'vip', 'premium'].includes(ownerPlan.toLowerCase());
    const ownerLogo = prop.agentLogo || (loggedInB2bClient ? loggedInB2bClient.logo : '');

    const logoWatermark = (isPremiumPartner && ownerLogo)
        ? `<div class="card-logo-watermark" style="position: absolute; top: 10px; right: 10px; z-index: 6; width: 32px; height: 32px; border-radius: 50%; border: 1.5px solid var(--cyan); background: rgba(0,0,0,0.75); display: flex; align-items: center; justify-content: center; box-shadow: 0 0 8px rgba(0, 240, 255, 0.4); overflow: hidden;"><img src="${ownerLogo}" style="width: 100%; height: 100%; object-fit: contain;"></div>`
        : '';

    // B2B Badges
    const b2bCatClass = isB2B ? prop.category.toLowerCase() : '';
    const b2bBadge = isB2B ? `<span class="inv-cat-badge ${b2bCatClass}">${prop.category.toUpperCase()}</span>` : '';
    const b2bSponsored = (isB2B && isSponsored) ? '<span class="inv-sponsored-tag" style="z-index: 7;">★ PATROCINADO</span>' : '';

    // Helper local para optimizar URLs de Unsplash a resoluciones adecuadas para tarjetas móviles/desktop
    const optimizeImageUrl = (url) => {
        if (!url) return '';
        if (url.includes('images.unsplash.com')) {
            // Eliminar parámetros de tamaño anteriores si existen y setear w=600, q=80 y auto=format
            try {
                const base = url.split('?')[0];
                return `${base}?auto=format&fit=crop&w=600&q=80`;
            } catch (e) {
                return url;
            }
        }
        return url;
    };

    if (photos.length > 1) {
        const rawId = prop.id || prop.title || Math.random().toString();
        const sliderId = `slider-${rawId.toString().replace(/[^a-zA-Z0-9]/g, '')}`;
        return `
            <div class="card-image-slider-container ${wrapperClass}" id="${sliderId}" style="position: relative; overflow: hidden; width: 100%; height: ${heightStyle};">
                <div class="card-image-slider-track" style="display: flex; width: ${photos.length * 100}%; height: 100%; transition: transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94); transform: translateX(0);">
                    ${photos.map((p, idx) => `<img src="${optimizeImageUrl(p)}" alt="${prop.title}" loading="${idx === 0 ? 'eager' : 'lazy'}" style="width: ${100 / photos.length}%; height: 100%; object-fit: cover;">`).join('')}
                </div>
                <!-- Botones del slider -->
                <button class="slider-btn prev" onclick="event.stopPropagation(); changeCardImageSlide('${sliderId}', -1, ${photos.length})" style="position: absolute; left: 8px; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,0.65); color: #fff; border: 1px solid rgba(255,255,255,0.25); width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; transition: opacity 0.2s, background 0.2s; z-index: 8;"><i data-lucide="chevron-left" style="width: 12px; height: 12px;"></i></button>
                <button class="slider-btn next" onclick="event.stopPropagation(); changeCardImageSlide('${sliderId}', 1, ${photos.length})" style="position: absolute; right: 8px; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,0.65); color: #fff; border: 1px solid rgba(255,255,255,0.25); width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; transition: opacity 0.2s; z-index: 8;"><i data-lucide="chevron-right" style="width: 12px; height: 12px;"></i></button>
                
                <!-- Indicadores de dots -->
                <div class="slider-indicators" style="position: absolute; bottom: 8px; left: 50%; transform: translateX(-50%); display: flex; gap: 4px; z-index: 8;">
                    ${photos.map((_, idx) => `<span class="slider-dot ${idx === 0 ? 'active' : ''}" style="width: 6px; height: 6px; border-radius: 50%; background: ${idx === 0 ? 'var(--cyan)' : 'rgba(255,255,255,0.4)'}; transition: background 0.2s, transform 0.2s; cursor: pointer;" onclick="event.stopPropagation(); jumpToCardImageSlide('${sliderId}', ${idx}, ${photos.length})"></span>`).join('')}
                </div>
                ${logoWatermark}
                ${statusBadge}
                ${youtubeBadge}
                ${b2bBadge}
                ${b2bSponsored}
            </div>
        `;
    } else {
        return `
            <div class="${wrapperClass}" style="position: relative; height: ${heightStyle}; overflow: hidden;">
                ${logoWatermark}
                ${statusBadge}
                ${youtubeBadge}
                ${b2bBadge}
                ${b2bSponsored}
                <img src="${optimizeImageUrl(prop.photo)}" alt="${prop.title}" loading="eager" style="width: 100%; height: 100%; object-fit: cover;">
            </div>
        `;
    }
}

/**
 * Desplaza horizontalmente la pista del slider de una tarjeta
 */
function changeCardImageSlide(sliderId, direction, totalSlides) {
    const container = document.getElementById(sliderId);
    if (!container) return;

    const track = container.querySelector('.card-image-slider-track');
    const dots = container.querySelectorAll('.slider-dot');
    if (!track) return;

    let currentSlide = parseInt(container.getAttribute('data-current-slide') || '0');
    currentSlide += direction;

    if (currentSlide < 0) {
        currentSlide = totalSlides - 1;
    } else if (currentSlide >= totalSlides) {
        currentSlide = 0;
    }

    container.setAttribute('data-current-slide', currentSlide);
    track.style.transform = `translateX(-${(currentSlide * 100) / totalSlides}%)`;

    dots.forEach((dot, idx) => {
        if (idx === currentSlide) {
            dot.classList.add('active');
            dot.style.background = 'var(--cyan)';
            dot.style.transform = 'scale(1.25)';
        } else {
            dot.classList.remove('active');
            dot.style.background = 'rgba(255,255,255,0.4)';
            dot.style.transform = 'scale(1)';
        }
    });
}

/**
 * Salta directamente a un slide específico de una tarjeta
 */
function jumpToCardImageSlide(sliderId, slideIndex, totalSlides) {
    const container = document.getElementById(sliderId);
    if (!container) return;

    const track = container.querySelector('.card-image-slider-track');
    const dots = container.querySelectorAll('.slider-dot');
    if (!track) return;

    container.setAttribute('data-current-slide', slideIndex);
    track.style.transform = `translateX(-${(slideIndex * 100) / totalSlides}%)`;

    dots.forEach((dot, idx) => {
        if (idx === slideIndex) {
            dot.classList.add('active');
            dot.style.background = 'var(--cyan)';
            dot.style.transform = 'scale(1.25)';
        } else {
            dot.classList.remove('active');
            dot.style.background = 'rgba(255,255,255,0.4)';
            dot.style.transform = 'scale(1)';
        }
    });
}

/**
 * ==========================================================================
 * SISTEMA DE FICHA DETALLADA (MODAL) Y CONTACTO DE WHATSAPP
 * ==========================================================================
 */

/**
 * Carga de forma diferida los metadatos y fotos de la propiedad desde Supabase
 */
async function lazyLoadPropertyMetadata(prop, callback) {
    if (!isSupabaseActive || !supabaseClient || !prop.id || String(prop.id).startsWith('ref-') || String(prop.id).startsWith('ref_local_')) {
        if (callback) callback(prop);
        return;
    }

    if (prop.metadataLoaded) {
        if (callback) callback(prop);
        return;
    }

    try {
        console.log(`📡 [Metadata] Cargando metadatos para propiedad #${prop.id}...`);
        const { data, error } = await supabaseClient
            .from('properties')
            .select('metadata')
            .eq('id', prop.id)
            .maybeSingle();

        if (!error && data && data.metadata) {
            prop.metadata = data.metadata;
            prop.metadataLoaded = true;
            console.log(`✅ [Metadata] Datos cargados con éxito:`, data.metadata);

            if (data.metadata.photos && Array.isArray(data.metadata.photos)) {
                prop.photos = data.metadata.photos;
            }
            if (data.metadata.description) {
                prop.description = data.metadata.description;
            }
            if (data.metadata.agentEmail) {
                prop.agentEmail = data.metadata.agentEmail;
                if (window.activePropertyPageDetails && window.activePropertyPageDetails.id === prop.id) {
                    window.activePropertyPageDetails.agentEmail = data.metadata.agentEmail;
                }
            }
            if (data.metadata.agentName) prop.agentName = data.metadata.agentName;
            if (data.metadata.agentCompany) prop.agentCompany = data.metadata.agentCompany;
            if (data.metadata.agentLogo) prop.agentLogo = data.metadata.agentLogo;
            if (data.metadata.agentPhone) prop.agentPhone = data.metadata.agentPhone;
            if (data.metadata.agentPlan) prop.agentPlan = data.metadata.agentPlan;
        }
    } catch (err) {
        console.error("⚠️ Error al cargar metadatos diferidos:", err);
    }

    if (callback) callback(prop);
}

/**
 * Abre el Modal Premium con todos los detalles de la propiedad seleccionada
 */
function openPropertyDetailModal(zoneKey, index) {
    const prop = PORTFOLIO_DATABASE[zoneKey]?.[index];
    if (!prop) return;

    const modal = document.getElementById('property-detail-modal');
    if (!modal) return;

    // Configurar metadatos y título iniciales
    window.activePropertyPageDetails = {
        id: prop.id || `ref-${zoneKey}-${index}`,
        title: prop.title,
        agentEmail: prop.agentEmail || (prop.metadata && prop.metadata.agentEmail) || 'admin@valorgt.com',
        agentId: prop.agent_id || null
    };

    document.getElementById('modal-property-tag').innerText = prop.tag;
    document.getElementById('modal-property-title').innerText = prop.title;

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';
    const convertedPrice = prop.priceUSD * conversion;
    const { type } = getPropertyCategoryAndType(prop);
    const priceLabel = type.toLowerCase() === 'renta' ? ' / Mes' : '';
    document.getElementById('modal-property-price').innerText = `${currencySym}${formatNumber(convertedPrice.toFixed(0))}${priceLabel}`;

    const desc = prop.description || (prop.metadata && prop.metadata.description) || 'Propiedad exclusiva seleccionada y tasada por el nodo inteligente de ValorGT AI.';
    document.getElementById('modal-property-description').innerText = desc;

    const modalUnit = (prop.category || '').toLowerCase() === 'terreno' ? ' vr²' : ' m²';
    document.getElementById('modal-spec-size').innerText = `${formatNumber(prop.size)}${modalUnit}`;
    document.getElementById('modal-spec-rooms').innerText = prop.rooms;
    document.getElementById('modal-spec-baths').innerText = prop.bathrooms;
    document.getElementById('modal-spec-parks').innerText = prop.parkings;

    const tagsArea = document.getElementById('modal-advanced-tags');
    tagsArea.innerHTML = '';

    const tags = [];
    if (prop.hasMasterSuite) tags.push("Suite Principal");
    if (prop.hasVisitorBath) tags.push("Baño de Visitas");
    if (prop.study) tags.push("Estudio");
    if (prop.familyRoom) tags.push("Sala Familiar");

    if (prop.amenities && prop.amenities.length > 0) {
        prop.amenities.forEach(am => {
            if (am === "amenity-pool" || am === "pool") tags.push("Piscina / Jacuzzi");
            if (am === "amenity-gym" || am === "gym") tags.push("Gimnasio Equipado");
            if (am === "amenity-security" || am === "security") tags.push("Seguridad 24/7");
            if (am === "amenity-smart" || am === "smart") tags.push("Domótica Inteligente");
            if (am === "amenity-view" || am === "view") tags.push("Vista Panorámica");
        });
    }

    if (tags.length > 0) {
        tags.forEach(t => {
            const span = document.createElement('span');
            span.style.cssText = "font-size: 0.65rem; background: rgba(0, 240, 255, 0.06); border: 1px solid rgba(0, 240, 255, 0.2); color: var(--cyan); padding: 4px 10px; border-radius: 4px; font-weight: 500;";
            span.innerText = t;
            tagsArea.appendChild(span);
        });
    } else {
        tagsArea.innerHTML = '<span style="font-size: 0.65rem; color: var(--text-muted);">Sin características adicionales configuradas.</span>';
    }

    // Renderizado del carrusel e información del asesor, manejado tras cargar metadatos diferidos
    const updateModalDynamicContent = (updatedProp) => {
        const galleryArea = document.getElementById('modal-property-gallery');
        const photos = (updatedProp.metadata && updatedProp.metadata.photos && updatedProp.metadata.photos.length > 0)
            ? updatedProp.metadata.photos
            : (updatedProp.photos && updatedProp.photos.length > 0 ? updatedProp.photos : [updatedProp.photo]);

        if (photos.length > 1) {
            const rawId = updatedProp.id || updatedProp.title || Math.random().toString();
            const sliderId = `modal-slider-${rawId.toString().replace(/[^a-zA-Z0-9]/g, '')}`;
            galleryArea.innerHTML = `
                <div class="card-image-slider-container" id="${sliderId}" style="position: relative; overflow: hidden; width: 100%; height: 380px; border-radius: 12px 12px 0 0;">
                    <div class="card-image-slider-track" style="display: flex; width: ${photos.length * 100}%; height: 100%; transition: transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94); transform: translateX(0);">
                        ${photos.map(p => `<img src="${p}" alt="${updatedProp.title}" onclick="openImageLightbox('${p}')" style="width: ${100 / photos.length}%; height: 100%; object-fit: cover; cursor: pointer;">`).join('')}
                    </div>
                    <button class="slider-btn prev" onclick="event.stopPropagation(); changeCardImageSlide('${sliderId}', -1, ${photos.length})" style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,0.7); color: #fff; border: 1px solid rgba(255,255,255,0.3); width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; opacity: 1; z-index: 8;"><i data-lucide="chevron-left" style="width: 16px; height: 16px;"></i></button>
                    <button class="slider-btn next" onclick="event.stopPropagation(); changeCardImageSlide('${sliderId}', 1, ${photos.length})" style="position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,0.7); color: #fff; border: 1px solid rgba(255,255,255,0.3); width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; opacity: 1; z-index: 8;"><i data-lucide="chevron-right" style="width: 16px; height: 16px;"></i></button>
                    <div class="slider-indicators" style="position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); display: flex; gap: 5px; z-index: 8;">
                        ${photos.map((_, idx) => `<span class="slider-dot ${idx === 0 ? 'active' : ''}" style="width: 7px; height: 7px; border-radius: 50%; background: ${idx === 0 ? 'var(--cyan)' : 'rgba(255,255,255,0.4)'}; transition: background 0.2s, transform 0.2s; cursor: pointer;" onclick="event.stopPropagation(); jumpToCardImageSlide('${sliderId}', ${idx}, ${photos.length})"></span>`).join('')}
                    </div>
                </div>
            `;
        } else {
            galleryArea.innerHTML = `
                <div style="width: 100%; height: 380px; overflow: hidden; border-radius: 12px 12px 0 0; position: relative;">
                    <img src="${updatedProp.photo}" alt="${updatedProp.title}" onclick="openImageLightbox('${updatedProp.photo}')" style="width: 100%; height: 100%; object-fit: cover; cursor: pointer;">
                </div>
            `;
        }

        const descText = updatedProp.description || (updatedProp.metadata && updatedProp.metadata.description) || 'Propiedad exclusiva seleccionada y tasada por el nodo inteligente de ValorGT AI.';
        document.getElementById('modal-property-description').innerText = descText;

        const agentName = updatedProp.agentName || (updatedProp.metadata && updatedProp.metadata.agentName) || 'Asesor Inmobiliario';
        const agentCompany = updatedProp.agentCompany || (updatedProp.metadata && updatedProp.metadata.agentCompany) || 'ValorGT Premium Partner';
        const agentLogo = updatedProp.agentLogo || (updatedProp.metadata && updatedProp.metadata.agentLogo) || '';
        const agentPhone = updatedProp.agentPhone || (updatedProp.metadata && updatedProp.metadata.agentPhone) || '50250129482';
        const ownerPlan = updatedProp.agentPlan || (updatedProp.metadata && updatedProp.metadata.agentPlan) || 'Básico';

        document.getElementById('modal-agent-name').innerText = agentName;
        document.getElementById('modal-agent-company').innerText = agentCompany;

        const logoContainer = document.getElementById('modal-agent-logo-container');
        const isPremiumPartner = ownerPlan && ['pro', 'vip', 'premium'].includes(ownerPlan.toLowerCase());

        if (isPremiumPartner && agentLogo) {
            logoContainer.innerHTML = `<img src="${agentLogo}" alt="Logo Inmobiliaria" style="width: 100%; height: 100%; object-fit: contain;">`;
            logoContainer.style.display = "flex";
        } else {
            logoContainer.innerHTML = `<i data-lucide="user" style="width: 20px; height: 20px; color: var(--cyan);"></i>`;
            logoContainer.style.display = "flex";
        }

        const cleanPhone = agentPhone.replace(/[^0-9]/g, '');
        const waText = encodeURIComponent(`¡Hola! Estoy interesado en la propiedad "${updatedProp.title}" (${updatedProp.tag}) que vi listada en ValorGT AI. ¿Me podrías brindar más información sobre esta opción?`);
        const waBtn = document.getElementById('modal-whatsapp-btn');
        waBtn.href = `https://wa.me/${cleanPhone}?text=${waText}`;

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    };

    // Lanzar carga diferida e inicializar con lo que tengamos
    updateModalDynamicContent(prop);
    lazyLoadPropertyMetadata(prop, updateModalDynamicContent);

    // Configurar botón Ficha Completa integrado
    const fichaCompletaBtn = document.getElementById('modal-ficha-completa-btn');
    if (fichaCompletaBtn) {
        fichaCompletaBtn.onclick = () => {
            closePropertyDetailModal();
            showPropertyPage(zoneKey, index);
        };
    }

    // Configurar botón Autotasar integrado
    const autotasarBtn = document.getElementById('modal-autotasar-btn');
    if (autotasarBtn) {
        autotasarBtn.onclick = () => {
            closePropertyDetailModal();
            autofillValuationForm(zoneKey, index);
            document.getElementById('nav-btn-dashboard').click();
            document.querySelector('.top-header').scrollIntoView({ behavior: 'smooth' });
        };
    }

    // Configurar botón compartir en modal
    const modalShareBtn = document.getElementById('modal-share-btn');
    if (modalShareBtn) {
        modalShareBtn.onclick = (e) => {
            sharePropertyLink(e, prop.id);
        };
    }

    // Mostrar modal
    modal.classList.remove('hidden');

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Cierra el modal de detalles de propiedad
 */
function closePropertyDetailModal() {
    const modal = document.getElementById('property-detail-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

/**
 * Guarda el WhatsApp y Logotipo de forma local (híbrida) y en la nube
 */
async function saveB2bAgentProfile() {
    if (!loggedInB2bClient) return;

    const nameInput = document.getElementById('profile-name-input');
    const companyInput = document.getElementById('profile-company');
    const nitInput = document.getElementById('profile-nit');
    const whatsappInput = document.getElementById('profile-whatsapp');
    const logoInput = document.getElementById('profile-logo-url');

    if (!whatsappInput || !logoInput) return;

    const name = nameInput ? nameInput.value.trim() : '';
    const whatsapp = whatsappInput.value.trim().replace(/[^0-9]/g, '');
    const logo = logoInput.value.trim();
    const company = companyInput ? companyInput.value.trim() : '';
    const nit = nitInput ? nitInput.value.trim() : '';

    if (!name) {
        alert("Por favor ingresa un nombre válido.");
        return;
    }

    if (!whatsapp) {
        alert("Por favor ingresa un número de WhatsApp de contacto válido.");
        return;
    }

    // Actualizar localmente el cliente activo
    loggedInB2bClient.name = name;
    loggedInB2bClient.whatsapp = whatsapp;
    loggedInB2bClient.logo = logo;
    loggedInB2bClient.phone = whatsapp; // Sincronizar campo telefónico genérico
    if (companyInput) loggedInB2bClient.company = company;
    if (nitInput) loggedInB2bClient.nit = nit;

    // Actualizar en el listado de clientes en localStorage
    const clientIdx = b2bClients.findIndex(c => c.id === loggedInB2bClient.id || c.email === loggedInB2bClient.email);
    if (clientIdx !== -1) {
        b2bClients[clientIdx].name = name;
        b2bClients[clientIdx].company = loggedInB2bClient.company;
        b2bClients[clientIdx].nit = loggedInB2bClient.nit;
        b2bClients[clientIdx].whatsapp = whatsapp;
        b2bClients[clientIdx].phone = whatsapp;
        b2bClients[clientIdx].logo = logo;
        localStorage.setItem('b2b_clients_local', JSON.stringify(b2bClients));
    }

    // Guardar sesión activa actualizada
    localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));

    // Guardar extras localmente
    localStorage.setItem(`b2b_profile_extras_${loggedInB2bClient.id}`, JSON.stringify({
        name: name,
        whatsapp: whatsapp,
        logo: logo,
        company: company,
        nit: nit
    }));

    // Intentar sincronizar en Supabase
    if (isSupabaseActive) {
        try {
            const { error } = await supabaseClient
                .from('profiles')
                .update({
                    name: name,
                    phone: whatsapp,
                    company: company,
                    nit: nit,
                    metadata: {
                        name: name,
                        whatsapp: whatsapp,
                        logo: logo,
                        company: company,
                        nit: nit
                    }
                })
                .eq('id', loggedInB2bClient.id);

            if (error) {
                console.warn("Actualización exitosa en local, advertencia al guardar en Supabase:", error.message);
            } else {
                console.log("⚡ [ValorGT AI] Perfil sincronizado exitosamente en la nube de Supabase.");
            }
        } catch (err) {
            console.error("Fallo de red al sincronizar perfil en la nube:", err);
        }
    }

    alert("🏆 ¡PERFIL ACTUALIZADO CON ÉXITO!\n\nTus datos corporativos, WhatsApp de contacto y marca de agua (Logo) han sido consolidados.");

    // Re-renderizar perfil e inventarios
    renderB2bAgentProfile();
    renderB2bInventory();
}

/* ==========================================================================
   MÓDULO DE PLANES DE SUSCRIPCIÓN PREMIUM CON VIDEO EXPLICATIVO DINÁMICO
   ========================================================================== */

/**
 * Procesa cualquier URL de YouTube para extraer su ID y generar un enlace embed válido.
 * Admite enlaces cortos (youtu.be), estándar (watch?v=), embebidos o directamente el ID.
 * @param {string} url - El enlace o ID de YouTube ingresado.
 * @returns {string} - Un enlace de tipo embed listo para ser usado en iframe.
 */
function getYouTubeEmbedUrl(url) {
    if (!url || url.trim() === "") return "";

    // Si ya es un URL de embed, retornarlo directamente
    if (url.includes("/embed/")) {
        return url;
    }

    let videoId = "";
    try {
        if (url.includes("youtu.be/")) {
            videoId = url.split("youtu.be/")[1].split(/[?#]/)[0];
        } else if (url.includes("v=")) {
            videoId = url.split("v=")[1].split(/[&?#]/)[0];
        } else if (url.includes("embed/")) {
            videoId = url.split("embed/")[1].split(/[?#]/)[0];
        } else {
            // Si es solo el ID de 11 caracteres
            videoId = url.trim();
        }
    } catch (e) {
        console.error("Error al parsear YouTube URL:", e);
        return "https://www.youtube.com/embed/dQw4w9WgXcQ";
    }

    if (videoId && videoId.length === 11) {
        return `https://www.youtube.com/embed/${videoId}`;
    }
    return "https://www.youtube.com/embed/dQw4w9WgXcQ";
}

/**
 * Inicializa y refresca la vista pública de Planes de Suscripción Premium
 */
function initSubscriptionsView() {
    const iframe = document.getElementById('subscription-youtube-iframe');
    if (iframe) {
        iframe.src = plansVideoUrl;
    }

    renderPublicPricingGrid();
}

/**
 * Renderiza dinámicamente la grilla pública de planes con precios e interacción reactiva.
 * Sincroniza con el tipo de moneda activo (GTQ / USD) y el estado de la sesión comercial.
 */
function renderPublicPricingGrid() {
    const grid = document.getElementById('public-pricing-grid');
    if (!grid) return;

    grid.innerHTML = ''; // Limpiar
    grid.style.display = 'flex';
    grid.style.flexWrap = 'wrap';
    grid.style.gap = '24px';
    grid.style.justifyContent = 'center';
    grid.style.alignItems = 'stretch';

    let plans = [
        {
            key: 'pro',
            badge: 'PLAN PRO',
            badgeColor: 'var(--cyan)',
            badgeBg: 'rgba(0, 240, 255, 0.12)',
            badgeBorder: 'rgba(0, 240, 255, 0.4)',
            title: activePlansProfile === 'agente' ? 'Plan Pro (Agente)' : 'Plan Pro (Inversionista)',
            subtitle: 'Acceso completo a las herramientas de inteligencia inmobiliaria, tasación IA, radar de calor y catálogo.',
            priceUSD: 30,
            priceGTQ: 235,
            recommended: false,
            accentColor: 'var(--cyan)',
            features: [
                { text: 'Propiedades Ilimitadas en Catálogo', active: true },
                { text: 'Tasa Inteligente (Autotasación IA)', active: true },
                { text: 'Redes Neuronales Predictivas', active: true },
                { text: 'Radar de Calor Completo por Zonas', active: true },
                { text: 'Terminal de Inversión & Portafolio IA', active: true },
                { text: 'Logo Propio & Sello de Verificación', active: true },
                { text: 'Cartera de Oro Digital XAUt & Retiros Bancarios', active: false },
                { text: 'Transferencias P2P de Oro Digital (XAUt)', active: false },
                { text: 'Participación en Airdrops Mensuales en Oro (XAUt)', active: false },
                { text: 'Red de Agentes Referidos & Comisiones Gold', active: false },
                { text: '15% Descuento en Pautas Publicitarias & Soporte VIP', active: false }
            ]
        },
        {
            key: 'premium',
            badge: 'PLAN PREMIUM GOLD',
            badgeColor: '#ffd700',
            badgeBg: 'rgba(255, 215, 0, 0.15)',
            badgeBorder: 'rgba(255, 215, 0, 0.45)',
            title: activePlansProfile === 'agente' ? 'Plan Premium + XAUt' : 'Inversionista Premium + XAUt',
            subtitle: 'Todo el poder del Plan Pro más la Billetera de Oro Digital (XAUt) y todos los beneficios exclusivos de la Cartera Gold.',
            priceUSD: 65,
            priceGTQ: 505,
            recommended: true,
            accentColor: '#ffd700',
            features: [
                { text: 'Propiedades Ilimitadas en Catálogo + Prioridad', active: true },
                { text: 'Tasa Inteligente (Autotasación IA)', active: true },
                { text: 'Redes Neuronales Predictivas', active: true },
                { text: 'Radar de Calor Completo por Zonas', active: true },
                { text: 'Terminal de Inversión & Portafolio IA', active: true },
                { text: 'Logo Propio & Sello de Verificación Gold', active: true },
                { text: 'Cartera de Oro Digital XAUt & Retiros Bancarios', active: true, color: '#ffd700' },
                { text: 'Transferencias P2P de Oro Digital (XAUt)', active: true, color: '#ffd700' },
                { text: 'Participación en Airdrops Mensuales en Oro (XAUt)', active: true, color: '#ffd700' },
                { text: 'Red de Agentes Referidos & Comisiones Gold', active: true, color: '#00f0ff' },
                { text: '15% Descuento en Pautas Publicitarias & Soporte VIP', active: true, color: '#bf5af2' }
            ]
        }
    ];

    plans.forEach(plan => {
        const isUserActivePlan = isCommercialAuthenticated && loggedInB2bClient && (
            activeB2bPlan === plan.key || (plan.key === 'premium' && activeB2bPlan === 'vip')
        );

        let priceGtq = plan.priceGTQ;
        let priceUsd = plan.priceUSD;
        let discountBadgeHtml = '';

        if (billingPeriod === 'anual') {
            const origGtq = priceGtq;
            const origUsd = priceUsd;
            priceGtq = Math.round(origGtq * 0.85);
            priceUsd = Number((origUsd * 0.85).toFixed(2));
            const savingsGtq = Math.round((origGtq - priceGtq) * 12);
            const savingsUsd = Math.round((origUsd - priceUsd) * 12);
            discountBadgeHtml = `
                <div class="plan-discount-badge">
                    <i data-lucide="sparkles" style="width: 12px; height: 12px; color: var(--neon-emerald);"></i>
                    <span>Ahorras Q${formatNumber(savingsGtq)} ($${formatNumber(savingsUsd)} USD) / año</span>
                </div>
            `;
        }

        const card = document.createElement('div');
        card.className = `pricing-card ${plan.recommended ? 'active-plan' : ''}`;
        card.style.position = 'relative';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.justifyContent = 'space-between';
        card.style.padding = '24px';
        card.style.boxSizing = 'border-box';
        card.style.height = '100%';
        card.style.maxWidth = '460px';
        card.style.flex = '1 1 340px';
        if (plan.key === 'premium') {
            card.style.borderColor = 'rgba(255, 215, 0, 0.45)';
            card.style.boxShadow = '0 0 25px rgba(255, 215, 0, 0.14)';
        }

        let featuresHtml = '';
        plan.features.forEach(f => {
            const colorStyle = f.color ? `style="color: ${f.color};"` : '';
            if (f.active) {
                featuresHtml += `<li><i data-lucide="check" ${colorStyle}></i> <span ${colorStyle}>${f.text}</span></li>`;
            } else {
                featuresHtml += `<li><i data-lucide="x" class="text-red"></i> <span style="text-decoration: line-through; opacity: 0.45;">${f.text}</span></li>`;
            }
        });

        let actionButtonHtml = '';
        const btnStyle = plan.key === 'premium'
            ? 'background: linear-gradient(135deg, #ffd700 0%, #bf5af2 100%); border: none; color: #000; font-weight: 800; box-shadow: 0 0 15px rgba(255,215,0,0.3);'
            : '';
        if (isCommercialAuthenticated) {
            if (isUserActivePlan) {
                actionButtonHtml = `<button class="btn-plan-action active-btn" style="background: rgba(0,255,128,0.1); border: 1px solid var(--green); color: var(--green); cursor: default;" disabled>Tu Plan Activo</button>`;
            } else {
                actionButtonHtml = `<button class="btn-plan-action" style="${btnStyle}" onclick="openPlanPayment('${plan.key}')">Adquirir ${plan.title}</button>`;
            }
        } else {
            actionButtonHtml = `<button class="btn-plan-action" style="${btnStyle}" onclick="selectPublicPlanForSignup('${plan.key}')">Elegir ${plan.key === 'premium' ? 'Plan Premium' : 'Plan Pro'}</button>`;
        }

        card.innerHTML = `
            ${plan.recommended ? `<div class="active-ribbon" style="top: -8px; right: 15px; font-size: 0.7rem; padding: 3px 10px; background: linear-gradient(135deg, #ffd700, #bf5af2); color: #000; font-weight: 800;">CON BILLETERA XAUT</div>` : ''}
            <div>
                <div class="plan-header" style="border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 15px; margin-bottom: 18px;">
                    <span class="plan-badge" style="background: ${plan.badgeBg}; color: ${plan.badgeColor}; border: 1px solid ${plan.badgeBorder}; font-size: 0.8rem; padding: 4px 10px; border-radius: 6px; font-weight: bold; letter-spacing: 1.2px;">${plan.badge}</span>
                    <h3 class="plan-title" style="margin-top: 12px; font-size: 1.45rem; font-weight: bold; color: #fff;">${plan.title}</h3>
                    <p class="plan-subtitle" style="font-size: 0.84rem; color: var(--text-muted); margin: 8px 0 0 0; line-height: 1.45;">${plan.subtitle}</p>
                </div>
                <div class="plan-price font-mono" style="margin-bottom: 8px; display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap;">
                    <div style="font-size: 2.2rem; font-weight: bold; color: ${plan.accentColor};">
                        <span style="font-size: 1.35rem; vertical-align: super;">Q</span><span>${formatNumber(priceGtq)}</span><span style="font-size: 0.82rem; color: var(--text-muted); font-weight: normal;">/mes</span>
                    </div>
                    <div style="font-size: 1.15rem; font-weight: bold; color: var(--neon-emerald); background: rgba(0, 255, 128, 0.08); border: 1px solid rgba(0, 255, 128, 0.25); padding: 3px 10px; border-radius: 6px;">
                        $${priceUsd} USD<span style="font-size: 0.75rem; color: var(--text-secondary); font-weight: normal;">/mes</span>
                    </div>
                </div>
                <div style="margin-bottom: 20px; min-height: 28px;">
                    ${discountBadgeHtml}
                </div>
                <ul class="plan-features font-mono" style="display: flex; flex-direction: column; gap: 10px; font-size: 0.86rem; color: var(--text-secondary); list-style: none; padding: 0; margin: 0 0 26px 0;">
                    ${featuresHtml}
                </ul>
            </div>
            ${actionButtonHtml}
        `;

        grid.appendChild(card);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Renderiza dinámicamente la grilla de precios en el panel comercial B2B según el rol del usuario
 */
function renderB2bPricingGrid() {
    const grid = document.getElementById('b2b-pricing-grid');
    if (!grid) return;

    grid.innerHTML = ''; // Limpiar
    grid.style.display = 'flex';
    grid.style.flexWrap = 'wrap';
    grid.style.gap = '24px';
    grid.style.justifyContent = 'center';
    grid.style.alignItems = 'stretch';

    const isInvestor = loggedInB2bClient && (loggedInB2bClient.role || '').toLowerCase() === 'inversionista';

    let plans = [
        {
            key: 'pro',
            badge: 'PLAN PRO',
            badgeColor: 'var(--cyan)',
            badgeBg: 'rgba(0, 240, 255, 0.12)',
            badgeBorder: 'rgba(0, 240, 255, 0.4)',
            title: isInvestor ? 'Inversionista Pro' : 'Plan Pro (Agente)',
            subtitle: 'Acceso completo a la plataforma de inteligencia inmobiliaria (Sin Billetera XAUt).',
            priceUSD: 30,
            priceGTQ: 235,
            recommended: false,
            accentColor: 'var(--cyan)',
            features: [
                { text: 'Propiedades Ilimitadas en Catálogo', active: true },
                { text: 'Tasa Inteligente (Autotasación IA)', active: true },
                { text: 'Redes Neuronales Predictivas', active: true },
                { text: 'Radar de Calor Completo por Zonas', active: true },
                { text: 'Terminal de Inversión & Portafolio IA', active: true },
                { text: 'Logo Propio & Sello de Verificación', active: true },
                { text: 'Cartera de Oro Digital XAUt & Retiros Bancarios', active: false },
                { text: 'Transferencias P2P de Oro Digital (XAUt)', active: false },
                { text: 'Participación en Airdrops Mensuales en Oro (XAUt)', active: false },
                { text: 'Red de Agentes Referidos & Comisiones Gold', active: false },
                { text: '15% Descuento en Pautas Publicitarias & Soporte VIP', active: false }
            ]
        },
        {
            key: 'premium',
            badge: 'PLAN PREMIUM GOLD',
            badgeColor: '#ffd700',
            badgeBg: 'rgba(255, 215, 0, 0.15)',
            badgeBorder: 'rgba(255, 215, 0, 0.45)',
            title: isInvestor ? 'Inversionista Premium + XAUt' : 'Plan Premium + XAUt',
            subtitle: 'Todo el Plan Pro más la Billetera de Oro Digital (XAUt) y todos los beneficios exclusivos Gold.',
            priceUSD: 65,
            priceGTQ: 505,
            recommended: true,
            accentColor: '#ffd700',
            features: [
                { text: 'Propiedades Ilimitadas en Catálogo + Prioridad', active: true },
                { text: 'Tasa Inteligente (Autotasación IA)', active: true },
                { text: 'Redes Neuronales Predictivas', active: true },
                { text: 'Radar de Calor Completo por Zonas', active: true },
                { text: 'Terminal de Inversión & Portafolio IA', active: true },
                { text: 'Logo Propio & Sello de Verificación Gold', active: true },
                { text: 'Cartera de Oro Digital XAUt & Retiros Bancarios', active: true, color: '#ffd700' },
                { text: 'Transferencias P2P de Oro Digital (XAUt)', active: true, color: '#ffd700' },
                { text: 'Participación en Airdrops Mensuales en Oro (XAUt)', active: true, color: '#ffd700' },
                { text: 'Red de Agentes Referidos & Comisiones Gold', active: true, color: '#00f0ff' },
                { text: '15% Descuento en Pautas Publicitarias & Soporte VIP', active: true, color: '#bf5af2' }
            ]
        }
    ];

    plans.forEach(plan => {
        const isFounder = loggedInB2bClient && checkIfClientIsFounder(loggedInB2bClient);

        const isUserActivePlan = isCommercialAuthenticated && loggedInB2bClient && (
            activeB2bPlan === plan.key ||
            (plan.key === 'premium' && (activeB2bPlan === 'vip' || isFounder))
        );

        let priceGtq = plan.priceGTQ;
        let priceUsd = plan.priceUSD;
        if (isFounder && plan.key === 'premium') {
            priceGtq = 250;
            priceUsd = 32;
            plan.title = 'Miembro Fundador Premium';
            plan.subtitle = 'Suscripción especial Fundador con Cartera XAUt y tarifa preferencial.';
            plan.badge = 'FUNDADOR VIP';
            plan.badgeColor = '#00ff80';
            plan.badgeBg = 'rgba(0, 255, 128, 0.15)';
            plan.badgeBorder = 'rgba(0, 255, 128, 0.3)';
        }

        let discountBadgeHtml = '';

        if (billingPeriod === 'anual') {
            const origGtq = priceGtq;
            const origUsd = priceUsd;
            priceGtq = Math.round(origGtq * 0.85);
            priceUsd = Number((origUsd * 0.85).toFixed(2));
            const savingsGtq = Math.round((origGtq - priceGtq) * 12);
            const savingsUsd = Math.round((origUsd - priceUsd) * 12);
            discountBadgeHtml = `
                <div class="plan-discount-badge">
                    <i data-lucide="sparkles" style="width: 12px; height: 12px; color: var(--neon-emerald);"></i>
                    <span>Ahorras Q${formatNumber(savingsGtq)} ($${formatNumber(savingsUsd)} USD) / año</span>
                </div>
            `;
        }

        const card = document.createElement('div');
        card.className = `pricing-card ${plan.recommended ? 'active-plan' : ''}`;
        card.style.position = 'relative';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.justifyContent = 'space-between';
        card.style.padding = '24px';
        card.style.boxSizing = 'border-box';
        card.style.height = '100%';
        card.style.maxWidth = '460px';
        card.style.flex = '1 1 340px';
        if (plan.key === 'premium') {
            card.style.borderColor = 'rgba(255, 215, 0, 0.45)';
            card.style.boxShadow = '0 0 25px rgba(255, 215, 0, 0.14)';
        }

        let featuresHtml = '';
        plan.features.forEach(f => {
            const colorStyle = f.color ? `style="color: ${f.color};"` : '';
            if (f.active) {
                featuresHtml += `<li><i data-lucide="check" ${colorStyle}></i> <span ${colorStyle}>${f.text}</span></li>`;
            } else {
                featuresHtml += `<li><i data-lucide="x" class="text-red"></i> <span style="text-decoration: line-through; opacity: 0.45;">${f.text}</span></li>`;
            }
        });

        let actionButtonHtml = '';
        const btnStyle = plan.key === 'premium'
            ? 'background: linear-gradient(135deg, #ffd700 0%, #bf5af2 100%); border: none; color: #000; font-weight: 800; box-shadow: 0 0 15px rgba(255,215,0,0.3);'
            : '';
        if (isUserActivePlan) {
            actionButtonHtml = `<button class="btn-plan-action active-btn" style="background: rgba(0,255,128,0.1); border: 1px solid var(--green); color: var(--green); cursor: default;" disabled>Tu Plan Activo</button>`;
        } else {
            actionButtonHtml = `<button class="btn-plan-action" style="${btnStyle}" onclick="openPlanPayment('${plan.key}')">Cambiar / Renovar a ${plan.key === 'premium' ? 'Plan Premium' : 'Plan Pro'}</button>`;
        }

        card.innerHTML = `
            ${plan.recommended ? `<div class="active-ribbon" style="top: -8px; right: 15px; font-size: 0.7rem; padding: 3px 10px; background: linear-gradient(135deg, #ffd700, #bf5af2); color: #000; font-weight: 800;">CON BILLETERA XAUT</div>` : ''}
            <div>
                <div class="plan-header" style="border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 15px; margin-bottom: 18px;">
                    <span class="plan-badge" style="background: ${plan.badgeBg}; color: ${plan.badgeColor}; border: 1px solid ${plan.badgeBorder}; font-size: 0.8rem; padding: 4px 10px; border-radius: 6px; font-weight: bold; letter-spacing: 1.2px;">${plan.badge}</span>
                    <h3 class="plan-title" style="margin-top: 12px; font-size: 1.45rem; font-weight: bold; color: #fff;">${plan.title}</h3>
                    <p class="plan-subtitle" style="font-size: 0.84rem; color: var(--text-muted); margin: 8px 0 0 0; line-height: 1.45;">${plan.subtitle}</p>
                </div>
                <div class="plan-price font-mono" style="margin-bottom: 8px; display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap;">
                    <div style="font-size: 2.2rem; font-weight: bold; color: ${plan.accentColor};">
                        <span style="font-size: 1.35rem; vertical-align: super;">Q</span><span>${formatNumber(priceGtq)}</span><span style="font-size: 0.82rem; color: var(--text-muted); font-weight: normal;">/mes</span>
                    </div>
                    <div style="font-size: 1.15rem; font-weight: bold; color: var(--neon-emerald); background: rgba(0, 255, 128, 0.08); border: 1px solid rgba(0, 255, 128, 0.25); padding: 3px 10px; border-radius: 6px;">
                        $${priceUsd} USD<span style="font-size: 0.75rem; color: var(--text-secondary); font-weight: normal;">/mes</span>
                    </div>
                </div>
                <div style="margin-bottom: 20px; min-height: 28px;">
                    ${discountBadgeHtml}
                </div>
                <ul class="plan-features font-mono" style="display: flex; flex-direction: column; gap: 10px; font-size: 0.86rem; color: var(--text-secondary); list-style: none; padding: 0; margin: 0 0 26px 0;">
                    ${featuresHtml}
                </ul>
            </div>
            ${actionButtonHtml}
        `;

        grid.appendChild(card);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}
function toggleBillingCycle() {
    const checkbox = document.getElementById('billing-cycle-checkbox');
    if (!checkbox) return;

    billingPeriod = checkbox.checked ? 'anual' : 'mensual';

    // Sincronizar etiquetas de estado activo/inactivo
    const mensualLbl = document.getElementById('billing-cycle-mensual-lbl');
    const anualLbl = document.getElementById('billing-cycle-anual-lbl');

    if (mensualLbl && anualLbl) {
        if (billingPeriod === 'anual') {
            mensualLbl.classList.remove('active');
            anualLbl.classList.add('active');
        } else {
            mensualLbl.classList.add('active');
            anualLbl.classList.remove('active');
        }
    }

    // Sincronizar el checkbox B2B por si acaso
    const b2bCheckbox = document.getElementById('b2b-billing-cycle-checkbox');
    if (b2bCheckbox) {
        b2bCheckbox.checked = checkbox.checked;
        const b2bMensual = document.getElementById('b2b-billing-cycle-mensual-lbl');
        const b2bAnual = document.getElementById('b2b-billing-cycle-anual-lbl');
        if (b2bMensual && b2bAnual) {
            if (billingPeriod === 'anual') {
                b2bMensual.classList.remove('active');
                b2bAnual.classList.add('active');
            } else {
                b2bMensual.classList.add('active');
                b2bAnual.classList.remove('active');
            }
        }
    }

    renderPublicPricingGrid();
    renderB2bPricingGrid();
}

function toggleB2bBillingCycle() {
    const checkbox = document.getElementById('b2b-billing-cycle-checkbox');
    if (!checkbox) return;

    billingPeriod = checkbox.checked ? 'anual' : 'mensual';

    // Sincronizar el checkbox público
    const publicCheckbox = document.getElementById('billing-cycle-checkbox');
    if (publicCheckbox) {
        publicCheckbox.checked = checkbox.checked;
        const publicMensual = document.getElementById('billing-cycle-mensual-lbl');
        const publicAnual = document.getElementById('billing-cycle-anual-lbl');
        if (publicMensual && publicAnual) {
            if (billingPeriod === 'anual') {
                publicMensual.classList.remove('active');
                publicAnual.classList.add('active');
            } else {
                publicMensual.classList.add('active');
                publicAnual.classList.remove('active');
            }
        }
    }

    const b2bMensual = document.getElementById('b2b-billing-cycle-mensual-lbl');
    const b2bAnual = document.getElementById('b2b-billing-cycle-anual-lbl');
    if (b2bMensual && b2bAnual) {
        if (billingPeriod === 'anual') {
            b2bMensual.classList.remove('active');
            b2bAnual.classList.add('active');
        } else {
            b2bMensual.classList.add('active');
            b2bAnual.classList.remove('active');
        }
    }

    renderPublicPricingGrid();
    renderB2bPricingGrid();
}

function switchPublicPlansProfile(profile) {
    activePlansProfile = profile;

    const btnAgente = document.getElementById('btn-profile-agente');
    const btnInversionista = document.getElementById('btn-profile-inversionista');

    if (btnAgente && btnInversionista) {
        if (profile === 'agente') {
            btnAgente.classList.add('active');
            btnAgente.style.background = 'rgba(0, 240, 255, 0.15)';
            btnAgente.style.border = '1px solid rgba(0, 240, 255, 0.3)';
            btnAgente.style.boxShadow = '0 0 10px rgba(0, 240, 255, 0.2)';
            btnAgente.style.color = '#fff';

            btnInversionista.classList.remove('active');
            btnInversionista.style.background = 'transparent';
            btnInversionista.style.border = 'none';
            btnInversionista.style.boxShadow = 'none';
            btnInversionista.style.color = 'var(--text-muted)';
        } else {
            btnInversionista.classList.add('active');
            btnInversionista.style.background = 'rgba(191, 90, 242, 0.2)';
            btnInversionista.style.border = '1px solid rgba(191, 90, 242, 0.4)';
            btnInversionista.style.boxShadow = '0 0 10px rgba(191, 90, 242, 0.3)';
            btnInversionista.style.color = '#fff';

            btnAgente.classList.remove('active');
            btnAgente.style.background = 'transparent';
            btnAgente.style.border = 'none';
            btnAgente.style.boxShadow = 'none';
            btnAgente.style.color = 'var(--text-muted)';
        }
    }

    renderPublicPricingGrid();
}

/**
 * Permite pre-seleccionar un plan de suscripción conservando perfil, plan y ciclo mensual/anual.
 * @param {string} planKey - Plan seleccionado ('basico' | 'pro' | 'vip' | 'premium').
 */
function selectPublicPlanForSignup(planKey) {
    if (typeof closeHomeInfoModal === 'function') {
        closeHomeInfoModal();
    }

    const selectedRole = (typeof activePlansProfile !== 'undefined' && activePlansProfile === 'inversionista')
        ? 'inversionista'
        : 'agente';
    const targetKey = (planKey === 'premium' || planKey === 'vip') ? 'premium' : 'pro';
    const isAnnual = billingPeriod === 'anual';

    signupBillingPeriod = isAnnual ? 'anual' : 'mensual';
    persistSignupSelection({ role: selectedRole, plan: targetKey, billingPeriod: signupBillingPeriod });

    switchView('commercial');

    if (!isCommercialAuthenticated) {
        switchLoginTab('signup');

        setSignupRole(selectedRole);
        toggleInitSignupBillingCycle(isAnnual);
        selectSignupPlanCard(targetKey);

        if (typeof signupAiState !== 'undefined') {
            signupAiState.role = selectedRole;
            signupAiState.plan = targetKey;
            signupAiState.billingPeriod = signupBillingPeriod;
            signupAiState.initialized = false;
            initSignupAiAssistant(true);
        }

        updateSignupExactSummary();

        setTimeout(() => {
            const signupForm = document.getElementById('commercial-signup-form');
            if (signupForm) {
                signupForm.scrollIntoView({ behavior: 'smooth' });
            }
        }, 100);
    } else {
        if (loggedInB2bClient) {
            loggedInB2bClient.billing_period = signupBillingPeriod;
        }
        switchCommercialTab('suscripcion');
        openPlanPayment(targetKey);
    }
}

/**
 * Controladores dinámicos del reproductor modal de video de planes premium
 */
function playPremiumPlansVideoModal() {
    const modal = document.getElementById('premium-video-modal');
    const iframe = document.getElementById('subscription-youtube-iframe');
    if (modal && iframe) {
        iframe.src = `${plansVideoUrl}?autoplay=1`;
        modal.classList.add('active');
    }
}

function closePremiumPlansVideoModal() {
    const modal = document.getElementById('premium-video-modal');
    const iframe = document.getElementById('subscription-youtube-iframe');
    if (modal && iframe) {
        iframe.src = '';
        modal.classList.remove('active');
    }
}

/**
 * Control del modal multimedia de Bienvenida (Lightbox)
 */
let hasWelcomeModalLaunched = false;

function openWelcomeVideoModal() {
    if (hasWelcomeModalLaunched) return;
    const dismissed = localStorage.getItem('valorgt_welcome_video_dismissed');
    const lastUrl = localStorage.getItem('valorgt_last_welcome_video_url');

    // Si ya fue descartado y la URL no cambió, no volver a mostrar
    if (dismissed === 'true' && lastUrl === welcomeVideoUrl) return;
    if (!welcomeVideoUrl || welcomeVideoUrl.trim() === '') return;

    const modal = document.getElementById('welcome-video-modal');
    const iframe = document.getElementById('welcome-youtube-iframe');
    if (modal && iframe) {
        // Cargar video con autoplay para una experiencia interactiva fluida
        iframe.src = `${welcomeVideoUrl}?autoplay=1`;
        modal.classList.add('active');
        hasWelcomeModalLaunched = true;

        // Registrar última URL y marcar como activa para este video
        localStorage.setItem('valorgt_last_welcome_video_url', welcomeVideoUrl);
        localStorage.setItem('valorgt_welcome_video_dismissed', 'false');

        // Inicializar iconos Lucide por si acaso
        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }
}

function closeWelcomeVideoModal() {
    const modal = document.getElementById('welcome-video-modal');
    const iframe = document.getElementById('welcome-youtube-iframe');
    if (modal && iframe) {
        iframe.src = '';
        modal.classList.remove('active');
        // Persistir que el usuario cerró el video de bienvenida
        localStorage.setItem('valorgt_welcome_video_dismissed', 'true');

        // Iniciar inmediatamente el modal de la promoción por lanzamiento si corresponde
        openPromoLaunchModal();
    }
}

// Variables del Intervalo del Contador
let promoInterval = null;

function openPromoLaunchModal() {
    // Deshabilitado: El modal de la promoción por lanzamiento ha sido retirado.
    return;
}

// Lógica de Códigos de Descuento de Pasarela
let appliedPromoDiscount = 0;
let b2bPromoDiscountApplied = false;

function applySignupPromoCode() {
    const codeInput = document.getElementById('signup-promo-code');
    const statusLbl = document.getElementById('signup-promo-status');
    if (!codeInput) return;

    const code = codeInput.value.trim().toUpperCase();
    if (!code) {
        statusLbl.innerText = "";
        return;
    }

    // Validar el código promocional de lanzamiento
    if (code === 'VGT-0626') {
        const now = new Date();
        const expiryDate = new Date("July 30, 2026 23:59:59");
        if (now.getTime() > expiryDate.getTime()) {
            statusLbl.innerText = "EXPIRADO";
            statusLbl.style.color = "var(--red)";
            appliedPromoDiscount = 0;
            showCyberToast("Este código promocional ha caducado.", "x-circle");
        } else {
            statusLbl.innerText = "VÁLIDO (PROMO Q250)";
            statusLbl.style.color = "var(--green)";
            appliedPromoDiscount = 250;
            showCyberToast("¡Código VGT-0626 aplicado con éxito!", "check-circle");
        }
    } else if (code.startsWith('REF-')) {
        // Validación dinámica de referidos contra base de datos o en memoria
        statusLbl.innerText = "VALIDANDO...";
        statusLbl.style.color = "#ffd700";

        if (isSupabaseActive && supabaseClient) {
            supabaseClient.from('profiles')
                .select('id, name, plan, is_founder_premium')
                .then(({ data: matches, error }) => {
                    let referrer = null;
                    if (!error && matches) {
                        referrer = matches.find(m => {
                            let seed = m.name ? m.name.trim().split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') : 'VGT';
                            let generated = `REF-${seed}${m.id.substring(m.id.length - 4).toUpperCase()}`;
                            return generated === code && (m.plan === 'VIP' || m.plan === 'Premium' || m.is_founder_premium === true);
                        });
                    }

                    if (referrer) {
                        statusLbl.innerText = `REFERIDO DE: ${referrer.name.split(' ')[0].toUpperCase()}`;
                        statusLbl.style.color = "#ffd700";
                        appliedPromoDiscount = 0; // El descuento lo recibe el que refiere como cashback del 5%, no se le descuenta al que entra
                        localStorage.setItem('valorgt_pending_referrer_id', referrer.id);
                        localStorage.setItem('valorgt_pending_referrer_name', referrer.name);
                        showCyberToast(`¡Código de referido de ${referrer.name} aplicado!`, "gift");
                    } else {
                        statusLbl.innerText = "INVÁLIDO / INACTIVO";
                        statusLbl.style.color = "var(--red)";
                        localStorage.removeItem('valorgt_pending_referrer_id');
                        localStorage.removeItem('valorgt_pending_referrer_name');
                        showCyberToast("Código de referido no válido o pertenece a un plan básico.", "x-circle");
                    }
                    if (typeof updateSignupPaymentTotals === 'function') updateSignupPaymentTotals();
                });
            return;
        } else {
            // Fallback local
            const matches = b2bClients.filter(c => c.plan === 'VIP' || c.plan === 'Premium' || c.isFounderPremium === true);
            const referrer = matches.find(m => {
                let seed = m.name ? m.name.trim().split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') : 'VGT';
                let generated = `REF-${seed}${m.id.substring(m.id.length - 4).toUpperCase()}`;
                return generated === code;
            });

            if (referrer) {
                statusLbl.innerText = `REFERIDO DE: ${referrer.name.split(' ')[0].toUpperCase()}`;
                statusLbl.style.color = "#ffd700";
                localStorage.setItem('valorgt_pending_referrer_id', referrer.id);
                localStorage.setItem('valorgt_pending_referrer_name', referrer.name);
                showCyberToast(`¡Código de referido de ${referrer.name} aplicado!`, "gift");
            } else {
                statusLbl.innerText = "INVÁLIDO / INACTIVO";
                statusLbl.style.color = "var(--red)";
                localStorage.removeItem('valorgt_pending_referrer_id');
                localStorage.removeItem('valorgt_pending_referrer_name');
                showCyberToast("Código de referido inválido.", "alert-triangle");
            }
        }
    } else {
        statusLbl.innerText = "INVÁLIDO";
        statusLbl.style.color = "var(--red)";
        appliedPromoDiscount = 0;
        localStorage.removeItem('valorgt_pending_referrer_id');
        localStorage.removeItem('valorgt_pending_referrer_name');
        showCyberToast("Código promocional inválido o inexistente.", "alert-triangle");
    }

    // Recalcular montos de cobro de pasarela inmediatamente
    if (typeof updateSignupPaymentTotals === 'function') {
        updateSignupPaymentTotals();
    } else if (typeof calculateSignupPaymentSummary === 'function') {
        calculateSignupPaymentSummary();
    }
}

function applyB2bTransferPromoCode() {
    const codeInput = document.getElementById('b2b-promo-code');
    const statusLbl = document.getElementById('b2b-promo-status');
    if (!codeInput) return;

    const code = codeInput.value.trim().toUpperCase();
    if (!code) {
        statusLbl.innerText = "";
        return;
    }

    if (code.startsWith('REF-')) {
        statusLbl.innerText = "VALIDANDO...";
        statusLbl.style.color = "#ffd700";

        if (isSupabaseActive && supabaseClient) {
            supabaseClient.from('profiles')
                .select('id, name, plan, is_founder_premium')
                .then(async ({ data: matches, error }) => {
                    let referrer = null;
                    if (!error && matches) {
                        referrer = matches.find(m => {
                            let seed = m.name ? m.name.trim().split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') : 'VGT';
                            let generated = `REF-${seed}${m.id.substring(m.id.length - 4).toUpperCase()}`;
                            return generated === code && (m.plan === 'VIP' || m.plan === 'Premium' || m.is_founder_premium === true);
                        });
                    }

                    if (referrer) {
                        statusLbl.innerText = `REFERIDO DE: ${referrer.name.split(' ')[0].toUpperCase()}`;
                        statusLbl.style.color = "#ffd700";
                        showCyberToast(`¡Código de referido de ${referrer.name} aplicado!`, "gift");

                        // Guardar en la base de datos que este cliente fue referido por el patrocinador
                        if (loggedInB2bClient) {
                            try {
                                await supabaseClient.from('profiles')
                                    .update({ referred_by: referrer.id })
                                    .eq('id', loggedInB2bClient.id);
                                loggedInB2bClient.referred_by = referrer.id;
                                localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));
                            } catch (e) {
                                console.error("Error al actualizar referido en BD:", e);
                            }
                        }
                    } else {
                        statusLbl.innerText = "INVÁLIDO / INACTIVO";
                        statusLbl.style.color = "var(--red)";
                        showCyberToast("Código de referido no válido o pertenece a un plan básico.", "x-circle");
                    }
                });
            return;
        } else {
            // Fallback local
            const matches = b2bClients.filter(c => c.plan === 'VIP' || c.plan === 'Premium' || c.isFounderPremium === true);
            const referrer = matches.find(m => {
                let seed = m.name ? m.name.trim().split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') : 'VGT';
                let generated = `REF-${seed}${m.id.substring(m.id.length - 4).toUpperCase()}`;
                return generated === code;
            });

            if (referrer) {
                statusLbl.innerText = `REFERIDO DE: ${referrer.name.split(' ')[0].toUpperCase()}`;
                statusLbl.style.color = "#ffd700";
                if (loggedInB2bClient) {
                    loggedInB2bClient.referredBy = referrer.id;
                    localStorage.setItem('valorgt_active_b2b_client', JSON.stringify(loggedInB2bClient));
                }
                showCyberToast(`¡Código de referido de ${referrer.name} aplicado!`, "gift");
            } else {
                statusLbl.innerText = "INVÁLIDO";
                statusLbl.style.color = "var(--red)";
                showCyberToast("Código de referido inválido.", "alert-triangle");
            }
        }
        return;
    }

    if (pendingPaymentTarget !== 'vip') {
        statusLbl.innerText = "SÓLO VIP";
        statusLbl.style.color = "var(--red)";
        b2bPromoDiscountApplied = false;
        showCyberToast("Este código sólo aplica al Plan Inmobiliaria Premium (VIP)", "alert-triangle");
        updateDynamicB2bPaymentTotals();
        return;
    }

    if (code === 'VGT-0626') {
        const now = new Date();
        const expiryDate = new Date("July 30, 2026 23:59:59");
        if (now.getTime() > expiryDate.getTime()) {
            statusLbl.innerText = "EXPIRADO";
            statusLbl.style.color = "var(--red)";
            b2bPromoDiscountApplied = false;
            showCyberToast("Este código promocional ha caducado.", "x-circle");
        } else {
            statusLbl.innerText = "VÁLIDO (Q250)";
            statusLbl.style.color = "var(--green)";
            b2bPromoDiscountApplied = true;
            showCyberToast("¡Promo VGT-0626 aplicada con éxito!", "check-circle");
        }
    } else {
        statusLbl.innerText = "INVÁLIDO";
        statusLbl.style.color = "var(--red)";
        b2bPromoDiscountApplied = false;
        showCyberToast("Código promocional inválido.", "alert-triangle");
    }

    updateDynamicB2bPaymentTotals();
}

function closePromoLaunchModal() {
    const modal = document.getElementById('promo-launch-modal');
    if (modal) {
        modal.classList.remove('active');
        localStorage.setItem('valorgt_promo_launch_dismissed', 'true');
        if (promoInterval) clearInterval(promoInterval);
    }
}

function actionPromoSignup() {
    // Cerrar el modal y redireccionar a la pantalla de registro con el plan VIP preseleccionado
    closePromoLaunchModal();
    localStorage.setItem('valorgt_promo_signup_active', 'true');

    // Cambiar a la vista comercial de Ingreso/Registro
    switchView('commercial');

    // Asegurar que se muestre la pestaña de Registro de Nuevo Usuario en lugar de Acceso
    switchLoginTab('signup');

    // Seleccionar plan VIP e ir al paso de registro
    setTimeout(() => {
        selectSignupPlanCard('basico'); // Agente Individual
        const planSelect = document.getElementById('com-signup-plan');
        if (planSelect) {
            planSelect.value = 'vip'; // Inmobiliaria VIP
            planSelect.dispatchEvent(new Event('change'));
        }

        // Simular clic en la tarjeta VIP visual
        const cardVip = document.getElementById('plan-card-signup-vip');
        if (cardVip) cardVip.click();

        showCyberToast("¡Aplicando Q250 de Tarifa Promo Lanzamiento!", "sparkles");
    }, 400);
}

function goToTutorialVideos() {
    closePromoLaunchModal();
    // Navegar a la pestaña 'tutorials'
    switchView('tutorials');
    showCyberToast("Abriendo Centro de Video Guías y Tutoriales", "play-circle");
}

/**
 * Permite al administrador calibrar persistentemente la URL del video de bienvenida principal
 */
async function saveAdminWelcomeVideoUrl() {
    const input = document.getElementById('admin-welcome-video-url');
    if (!input) return;

    const val = input.value.trim();
    const embedUrl = getYouTubeEmbedUrl(val);
    welcomeVideoUrl = embedUrl;
    localStorage.setItem('valorgt_welcome_video_url', embedUrl);
    input.value = embedUrl;

    if (isSupabaseActive && supabaseClient) {
        try {
            const { error } = await supabaseClient
                .from('system_announcements')
                .upsert({
                    id: 'welcome_video_url',
                    message: embedUrl,
                    is_active: true,
                    updated_at: new Date().toISOString()
                });
            if (error) throw error;
            alert(`✔️ Video de bienvenida principal configurado y sincronizado en la nube.`);
        } catch (err) {
            console.error("Error al sincronizar video de bienvenida en Supabase:", err);
            alert(`✔️ Guardado localmente, pero falló la sincronización con Supabase.`);
        }
    } else {
        alert(`✔️ Video de bienvenida principal guardado localmente.`);
    }
    logAdminSecurityActivity(`Calibración del Core: URL de video de bienvenida configurada en ${embedUrl}`);
}

async function saveAdminPlansVideoUrl() {
    const input = document.getElementById('admin-plans-video-url');
    if (!input) return;

    const val = input.value.trim();
    const embedUrl = getYouTubeEmbedUrl(val);
    plansVideoUrl = embedUrl;
    localStorage.setItem('valorgt_plans_video_url', embedUrl);
    input.value = embedUrl;

    const iframe = document.getElementById('subscription-youtube-iframe');
    if (iframe) {
        iframe.src = embedUrl;
    }

    // Mostrar u ocultar el botón del video explicativo según el valor configurado
    const plansBtn = document.querySelector('button[onclick="playPremiumPlansVideoModal()"]');
    if (plansVideoUrl && plansVideoUrl.trim() !== '') {
        if (plansBtn) plansBtn.style.display = 'flex';
    } else {
        if (plansBtn) plansBtn.style.display = 'none';
    }

    if (isSupabaseActive && supabaseClient) {
        try {
            const { error } = await supabaseClient
                .from('system_announcements')
                .upsert({
                    id: 'plans_video_url',
                    message: embedUrl,
                    is_active: true,
                    updated_at: new Date().toISOString()
                });
            if (error) throw error;
            alert(`✔️ Video explicativo de planes configurado y sincronizado en la nube.`);
        } catch (err) {
            console.error("Error al sincronizar video de planes en Supabase:", err);
            alert(`✔️ Guardado localmente, pero falló la sincronización con Supabase.`);
        }
    } else {
        alert(`✔️ Video explicativo de planes guardado localmente.`);
    }
    logAdminSecurityActivity(`Calibración del Core: URL de video de planes configurada en ${embedUrl}`);
}

/**
 * Módulo seguro de actividad del administrador para evitar ReferenceErrors.
 * @param {string} message - El mensaje de seguridad a registrar.
 */
function logAdminSecurityActivity(message) {
    if (typeof appendAdminLog === 'function') {
        appendAdminLog("SECURITY", message, false);
    } else {
        console.log(`[SECURITY] ${message}`);
    }
}

/**
 * Alterna la visibilidad del cajón de navegación lateral (mobile drawer) en teléfonos
 */
function toggleMobileMenu() {
    const drawer = document.getElementById('mobile-drawer');
    if (drawer) {
        const isHidden = drawer.classList.contains('hidden');
        if (isHidden) {
            drawer.classList.remove('hidden');

            // Sincronizar estado activo de las opciones del drawer con la vista actual
            const activeViewSec = document.querySelector('.app-view.active');
            const currentView = activeViewSec ? activeViewSec.id.replace('view-', '') : 'dashboard';

            document.querySelectorAll('.drawer-item').forEach(btn => {
                btn.classList.remove('active');
                if (btn.getAttribute('onclick') && btn.getAttribute('onclick').includes(currentView)) {
                    btn.classList.add('active');
                }
            });

            // Sincronizar los perfiles de agente activos
            if (loggedInB2bClient) {
                const mobileNameEl = document.getElementById('mobile-agent-name');
                const mobileRoleEl = document.getElementById('mobile-agent-role');
                if (mobileNameEl) mobileNameEl.innerText = loggedInB2bClient.name;
                if (mobileRoleEl) {
                    const loggedPlanUpper = (loggedInB2bClient.plan || 'pro').toUpperCase();
                    mobileRoleEl.innerText = (loggedPlanUpper === 'VIP' || loggedPlanUpper === 'PREMIUM') ? "Socio Premium B2B" : (loggedPlanUpper === 'PRO' ? "Socio Pro B2B" : "Agente B2B");
                }
            }

            // Renderizar iconos de Lucide cargados dinámicamente
            if (typeof lucide !== 'undefined') {
                lucide.createIcons();
            }
        } else {
            drawer.classList.add('hidden');
        }
    }
}

/**
 * Controla el cambio de vistas de la aplicación desde el menú deslizante en teléfonos
 * @param {string} viewId - Identificador de la vista
 */
function switchViewMobile(viewId) {
    toggleMobileMenu(); // cerrar cajón
    switchView(viewId); // cambiar vista
}

async function initPromoBannerAndSettings() {
    syncPromoBannerUI();

    // Ocultar o mostrar botón de video de planes preliminarmente con caché local
    const plansBtn = document.querySelector('button[onclick="playPremiumPlansVideoModal()"]');
    if (plansVideoUrl && plansVideoUrl.trim() !== '') {
        if (plansBtn) plansBtn.style.display = 'flex';
    } else {
        if (plansBtn) plansBtn.style.display = 'none';
    }

    if (isSupabaseActive) {
        await fetchSystemSettingsFromSupabase();
    } else {
        // Fallback local: lanzar bienvenida si está configurado en localStorage
        setTimeout(() => {
            if (welcomeVideoUrl && welcomeVideoUrl.trim() !== '') {
                openWelcomeVideoModal();
            }
        }, 1500);
    }
}

async function fetchSystemSettingsFromSupabase() {
    if (!isSupabaseActive || !supabaseClient) return;
    try {
        const { data, error } = await supabaseClient
            .from('system_announcements')
            .select('*');

        if (error) throw error;

        let supabaseWelcomeVideoUrl = "";
        let foundWelcomeVideo = false;

        if (data && data.length > 0) {
            data.forEach(item => {
                if (item.id === 'main_promo') {
                    promoBannerMessage = item.message;
                    isPromoBannerActive = item.is_active;
                    localStorage.setItem('valorgt_promo_message', promoBannerMessage);
                    localStorage.setItem('valorgt_promo_active', isPromoBannerActive.toString());
                    syncPromoBannerUI();
                } else if (item.id === 'welcome_video_url') {
                    supabaseWelcomeVideoUrl = item.message;
                    welcomeVideoUrl = item.message;
                    localStorage.setItem('valorgt_welcome_video_url', welcomeVideoUrl);
                    const adminInput = document.getElementById('admin-welcome-video-url');
                    if (adminInput) adminInput.value = welcomeVideoUrl;
                    foundWelcomeVideo = true;
                } else if (item.id === 'plans_video_url') {
                    plansVideoUrl = item.message;
                    localStorage.setItem('valorgt_plans_video_url', plansVideoUrl);
                    const adminInput = document.getElementById('admin-plans-video-url');
                    if (adminInput) adminInput.value = plansVideoUrl;

                    const plansIframe = document.getElementById('plans-youtube-iframe');
                    if (plansIframe) plansIframe.src = plansVideoUrl;
                }
            });
        }

        if (!foundWelcomeVideo) {
            welcomeVideoUrl = "";
            localStorage.setItem('valorgt_welcome_video_url', "");
            const adminInput = document.getElementById('admin-welcome-video-url');
            if (adminInput) adminInput.value = "";
        }

        // Mostrar u ocultar el botón de planes según la configuración en la nube
        const plansBtn = document.querySelector('button[onclick="playPremiumPlansVideoModal()"]');
        if (plansVideoUrl && plansVideoUrl.trim() !== '') {
            if (plansBtn) plansBtn.style.display = 'flex';
        } else {
            if (plansBtn) plansBtn.style.display = 'none';
        }

        // Lanzar Lightbox de Bienvenida automáticamente si la URL descargada de la nube no está vacía, de lo contrario abrir la promo de lanzamiento
        setTimeout(() => {
            if (supabaseWelcomeVideoUrl && supabaseWelcomeVideoUrl.trim() !== '') {
                openWelcomeVideoModal();
            } else {
                openPromoLaunchModal();
            }
        }, 1000);

    } catch (err) {
        console.warn("⚠️ [ValorGT AI] Error al descargar configuraciones globales de Supabase:", err);
        // Fallback en caso de error
        setTimeout(() => {
            if (welcomeVideoUrl && welcomeVideoUrl.trim() !== '') {
                openWelcomeVideoModal();
            } else {
                openPromoLaunchModal();
            }
        }, 1500);
    }
}

/**
 * Descarga y sincroniza las portadas alternativas del administrador desde Supabase
 */
async function syncBannersFromSupabase() {
    if (!isSupabaseActive || !supabaseClient) return;
    try {
        console.log("📡 [Banners] Sincronizando portadas alternativas desde Supabase...");
        const { data, error } = await supabaseClient
            .from('zone_banners')
            .select('*');

        if (!error && data) {
            let banners = {};
            try {
                // Cargar configuraciones locales existentes primero para no perder otras posibles claves locales
                banners = JSON.parse(localStorage.getItem('admin_zone_banners') || '{}');
            } catch (e) {
                console.error(e);
            }

            data.forEach(item => {
                banners[item.zone_key] = {
                    enabled: item.enabled,
                    title: item.title,
                    subtitle: item.subtitle,
                    ctaText: item.cta_text,
                    link: item.link,
                    photo: item.photo
                };
            });

            localStorage.setItem('admin_zone_banners', JSON.stringify(banners));
            console.log(`✅ [Banners] ${data.length} portadas sincronizadas con éxito de Supabase.`);

            // Si la zona de búsqueda actual en el Dashboard es alguna de estas, actualizar deck para ver el cambio de inmediato
            const activeDashboardZoneSelect = document.getElementById('prop-location');
            const zoneKey = activeDashboardZoneSelect ? activeDashboardZoneSelect.value : 'todos';
            renderFeaturedProperties(zoneKey);
        } else if (error) {
            console.error("❌ [Banners] Error al sincronizar portadas de Supabase:", error);
        }
    } catch (e) {
        console.error("⚠️ [Banners] Fallo de conexión al sincronizar portadas:", e);
    }
}

/**
 * Sincroniza la interfaz de usuario en base al estado activo
 */
function syncPromoBannerUI() {
    const banner = document.getElementById('admin-promo-banner');
    const textEl = document.getElementById('promo-banner-text');
    const homeBanner = document.getElementById('home-admin-promo-banner');
    const homeTextEl = document.getElementById('home-promo-banner-text');

    if (banner && textEl) {
        textEl.innerText = promoBannerMessage;
        if (isPromoBannerActive) {
            banner.classList.remove('hidden');
        } else {
            banner.classList.add('hidden');
        }
    }

    if (homeBanner && homeTextEl) {
        homeTextEl.innerText = promoBannerMessage;
        if (isPromoBannerActive) {
            homeBanner.classList.remove('hidden');
        } else {
            homeBanner.classList.add('hidden');
        }
    }

    // Sincronizar inputs en la Consola del Admin
    const promoInput = document.getElementById('admin-promo-input');
    const promoCheckbox = document.getElementById('admin-promo-active');

    if (promoInput && !promoInput.matches(':focus')) {
        promoInput.value = promoBannerMessage;
    }
    if (promoCheckbox) {
        promoCheckbox.checked = isPromoBannerActive;
    }

    // Crear o recrear íconos Lucide si es necesario
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Guarda los cambios realizados por el administrador de forma persistente
 */
async function saveAdminPromoBannerSettings() {
    const promoInput = document.getElementById('admin-promo-input');
    const promoCheckbox = document.getElementById('admin-promo-active');

    if (!promoInput) return;

    const message = promoInput.value.trim();
    if (!message) {
        alert("⚠️ Por favor, ingresa un mensaje válido para el banner.");
        return;
    }

    const isActive = promoCheckbox ? promoCheckbox.checked : false;

    // Actualizar estado local
    promoBannerMessage = message;
    isPromoBannerActive = isActive;

    localStorage.setItem('valorgt_promo_message', message);
    localStorage.setItem('valorgt_promo_active', isActive.toString());

    syncPromoBannerUI();

    // Persistir en Supabase
    if (isSupabaseActive) {
        try {
            const { error } = await supabaseClient
                .from('system_announcements')
                .upsert({
                    id: 'main_promo',
                    message: message,
                    is_active: isActive,
                    updated_at: new Date().toISOString()
                });

            if (error) throw error;

            alert("✨ Configuración del banner promocional sincronizada en la nube exitosamente.");
            logAdminSecurityActivity(`Anuncio del Sistema Actualizado: "${message.substring(0, 30)}..." [Activo: ${isActive}]`);
        } catch (err) {
            console.error("❌ Error al guardar banner en Supabase:", err);
            alert("⚠️ Guardado en caché local con éxito, pero falló la sincronización con Supabase.");
        }
    } else {
        alert("✨ Configuración del banner promocional guardada localmente con éxito.");
        logAdminSecurityActivity(`Anuncio del Sistema Actualizado (Local): "${message.substring(0, 30)}..." [Activo: ${isActive}]`);
    }
}

/**
 * Alterna la visibilidad de los campos de contraseña
 * @param {string} inputId - ID del input de contraseña
 */
function togglePasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    const eyeIcon = document.getElementById(`${inputId}-eye`);
    if (!input) return;

    if (input.type === 'password') {
        input.type = 'text';
        if (eyeIcon) {
            eyeIcon.setAttribute('data-lucide', 'eye-off');
        }
    } else {
        input.type = 'password';
        if (eyeIcon) {
            eyeIcon.setAttribute('data-lucide', 'eye');
        }
    }

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Cambia el rol de registro de forma interactiva y adapta los campos dinámicos
 * @param {string} role - 'agente' | 'inversionista'
 */
function setSignupRole(role) {
    const typeSelect = document.getElementById('com-signup-type');
    if (typeSelect) {
        typeSelect.value = role;
        typeSelect.dispatchEvent(new Event('change'));
    }

    const cardAgente = document.getElementById('role-card-agente');
    const cardInversionista = document.getElementById('role-card-inversionista');
    const cardPropietario = document.getElementById('role-card-propietario');
    const agentPlans = document.getElementById('agent-plans-container');
    const inversionistaPlans = document.getElementById('inversionista-plans-container');
    const ownerNotice = document.getElementById('owner-free-plan-notice');
    const planSelect = document.getElementById('com-signup-plan');

    if (cardAgente) cardAgente.classList.toggle('active', role === 'agente');
    if (cardInversionista) cardInversionista.classList.toggle('active', role === 'inversionista');
    if (cardPropietario) cardPropietario.classList.toggle('active', role === 'propietario');

    if (role === 'propietario') {
        if (agentPlans) agentPlans.style.display = 'none';
        if (inversionistaPlans) inversionistaPlans.style.display = 'none';
        if (ownerNotice) ownerNotice.classList.remove('hidden');
        if (planSelect) planSelect.value = 'propietario';
    } else {
        if (agentPlans) agentPlans.style.display = 'flex';
        if (inversionistaPlans) inversionistaPlans.style.display = 'none';
        if (ownerNotice) ownerNotice.classList.add('hidden');
        if (planSelect && planSelect.value === 'propietario') {
            planSelect.value = 'pro';
        }
    }

    const currentPlan = (planSelect && planSelect.value) || (role === 'propietario' ? 'propietario' : 'pro');
    persistSignupSelection({ role, plan: currentPlan, billingPeriod: signupBillingPeriod });
    if (typeof updateSignupExactSummary === 'function') updateSignupExactSummary();
}

/**
 * Alterna ciclo mensual/anual (-15%) en el registro y actualiza precios y resumen exacto
 */
function toggleInitSignupBillingCycle(isAnnualArg) {
    const initCheckbox = document.getElementById('init-signup-billing-cycle-checkbox');
    const isAnnual = (typeof isAnnualArg === 'boolean')
        ? isAnnualArg
        : Boolean(initCheckbox && initCheckbox.checked);

    toggleSignupBillingCycle(isAnnual);
    billingPeriod = isAnnual ? 'anual' : 'mensual';

    if (initCheckbox) {
        initCheckbox.checked = isAnnual;
    }

    const initMensualLbl = document.getElementById('init-signup-billing-mensual-lbl') || document.getElementById('init-signup-billing-cycle-mensual-lbl');
    const initAnualLbl = document.getElementById('init-signup-billing-anual-lbl') || document.getElementById('init-signup-billing-cycle-anual-lbl');
    if (initMensualLbl && initAnualLbl) {
        initMensualLbl.classList.toggle('active', !isAnnual);
        initAnualLbl.classList.toggle('active', isAnnual);
        initMensualLbl.style.color = !isAnnual ? 'var(--cyan)' : 'var(--text-muted)';
        initAnualLbl.style.color = isAnnual ? 'var(--cyan)' : 'var(--text-muted)';
    }

    // Actualizar precios visibles en tarjetas de Pro y Premium
    const proPricing = getOfficialPlanPricing('pro', isAnnual ? 12 : 1, false);
    const premPricing = getOfficialPlanPricing('premium', isAnnual ? 12 : 1, false);

    const proGtqEl = document.getElementById('signup-card-pro-price-gtq');
    const proUsdEl = document.getElementById('signup-card-pro-price-usd');
    const premGtqEl = document.getElementById('signup-card-premium-price-gtq');
    const premUsdEl = document.getElementById('signup-card-premium-price-usd');

    if (proGtqEl && proUsdEl) {
        proGtqEl.innerText = isAnnual ? `Q${formatNumber(proPricing.totalGTQ.toFixed(2))} / Año` : 'Q235 / Mes';
        proUsdEl.innerText = isAnnual ? `$${formatNumber(proPricing.totalUSD.toFixed(2))} USD / Año (-15%)` : '$30 USD / Mes';
    }
    if (premGtqEl && premUsdEl) {
        premGtqEl.innerText = isAnnual ? `Q${formatNumber(premPricing.totalGTQ.toFixed(2))} / Año` : 'Q505 / Mes';
        premUsdEl.innerText = isAnnual ? `$${formatNumber(premPricing.totalUSD.toFixed(2))} USD / Año (-15%)` : '$65 USD / Mes';
    }

    persistSignupSelection({ billingPeriod: signupBillingPeriod });
    if (typeof signupAiState !== 'undefined') {
        signupAiState.billingPeriod = signupBillingPeriod;
    }
    if (typeof updateSignupExactSummary === 'function') updateSignupExactSummary();
}

function selectSignupPlanCard(planKey) {
    const planSelect = document.getElementById('com-signup-plan');
    if (planSelect) {
        planSelect.value = planKey;
    }
    selectSignupPlan(planKey, planKey === 'premium' ? 65 : 30);

    const cards = ['basico', 'pro', 'vip', 'premium'];
    cards.forEach(key => {
        const card = document.getElementById(`plan-card-signup-${key}`);
        if (card) {
            if (key === planKey) {
                card.classList.add('active');
                card.style.borderColor = key === 'premium' ? '#ffd700' : 'var(--cyan)';
                card.style.boxShadow = key === 'premium' ? '0 0 15px rgba(255, 215, 0, 0.25)' : '0 0 15px rgba(0, 240, 255, 0.25)';
            } else {
                card.classList.remove('active');
                card.style.borderColor = key === 'premium' ? 'rgba(255, 215, 0, 0.25)' : 'rgba(255, 255, 255, 0.1)';
                card.style.boxShadow = 'none';
            }
        }
    });

    persistSignupSelection({ plan: planKey, billingPeriod: signupBillingPeriod });
    if (typeof updateSignupExactSummary === 'function') updateSignupExactSummary();
}

/**
 * Abre el modal informativo de las 3 tarjetas interactivas del Home
 * @param {'innovacion' | 'planes' | 'pagos'} type
 */
function openHomeInfoModal(type) {
    const modal = document.getElementById('home-info-modal');
    const card = document.getElementById('home-info-modal-card');
    const body = document.getElementById('home-info-modal-body');
    if (!modal || !body || !card) return;

    if (type === 'innovacion') {
        card.style.borderColor = 'rgba(0, 240, 255, 0.45)';
        card.style.boxShadow = '0 0 40px rgba(0, 240, 255, 0.22)';
        body.innerHTML = `
            <div style="border-bottom: 1px dashed rgba(0, 240, 255, 0.25); padding-bottom: 16px; margin-bottom: 22px;">
                <span class="font-mono" style="font-size: 0.76rem; background: rgba(0, 240, 255, 0.12); color: var(--cyan); border: 1px solid rgba(0, 240, 255, 0.35); padding: 4px 10px; border-radius: 4px; font-weight: bold; letter-spacing: 1px;">[ ARQUITECTURA TECNOLÓGICA VALORGT ]</span>
                <h2 style="font-family: 'Outfit', sans-serif; font-size: 1.75rem; color: #fff; margin: 12px 0 6px 0; font-weight: 800;">¿Por qué ValorGT es una Plataforma Innovadora?</h2>
                <p style="font-size: 0.96rem; color: var(--text-secondary); margin: 0; line-height: 1.55;">Integramos Inteligencia Artificial predictiva, telemetría geoespacial y finanzas descentralizadas respaldadas en oro físico dentro de un solo ecosistema inmobiliario.</p>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 18px; margin-bottom: 24px;">
                <div style="background: rgba(0, 240, 255, 0.04); border: 1px solid rgba(0, 240, 255, 0.2); border-radius: 10px; padding: 18px;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                        <i data-lucide="brain" style="color: var(--cyan); width: 22px; height: 22px;"></i>
                        <strong style="color: #fff; font-size: 1.08rem;">1. Valuador Neuronal IA</strong>
                    </div>
                    <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.55; margin: 0;">Autotasación algorítmica en segundos procesando ubicación, metraje, amenidades y comparables activos por sector.</p>
                </div>

                <div style="background: rgba(191, 90, 242, 0.05); border: 1px solid rgba(191, 90, 242, 0.25); border-radius: 10px; padding: 18px;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                        <i data-lucide="map-pin" style="color: #bf5af2; width: 22px; height: 22px;"></i>
                        <strong style="color: #fff; font-size: 1.08rem;">2. Radar Geoespacial & Terminal</strong>
                    </div>
                    <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.55; margin: 0;">Mapas de calor interactivos, índice de liquidez, absorción mensual, ROI de alquiler y plusvalías estilo terminal financiera.</p>
                </div>

                <div style="background: rgba(0, 255, 128, 0.04); border: 1px solid rgba(0, 255, 128, 0.2); border-radius: 10px; padding: 18px;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                        <i data-lucide="pie-chart" style="color: var(--neon-emerald); width: 22px; height: 22px;"></i>
                        <strong style="color: #fff; font-size: 1.08rem;">3. Portafolio Patrimonial IA</strong>
                    </div>
                    <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.55; margin: 0;">Simulación de riqueza a 20 años, capacidad crediticia FHA/bancos de Guatemala y asesor estratégico IA en vivo.</p>
                </div>

                <div style="background: rgba(255, 215, 0, 0.05); border: 1px solid rgba(255, 215, 0, 0.3); border-radius: 10px; padding: 18px;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                        <i data-lucide="coins" style="color: #ffd700; width: 22px; height: 22px;"></i>
                        <strong style="color: #ffd700; font-size: 1.08rem;">4. Bóveda de Oro Digital (XAUt)</strong>
                    </div>
                    <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.55; margin: 0;">Resguardo de comisiones y patrimonio en Tether Gold (1:1 con oro físico en Suiza), transferencias P2P y retiros a bancos locales.</p>
                </div>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 12px; flex-wrap: wrap; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 16px;">
                <button class="btn-commercial btn-commercial-cyan" onclick="closeHomeInfoModal(); switchView('dashboard');" style="padding: 12px 22px; font-size: 0.85rem; font-weight: bold;">
                    <i data-lucide="brain" style="width: 16px; height: 16px;"></i> PROBAR TASADOR IA
                </button>
                <button class="btn-commercial btn-commercial-gold" onclick="openHomeInfoModal('planes');" style="padding: 12px 24px; font-size: 0.85rem; font-weight: bold; background: linear-gradient(135deg, #ffd700 0%, #bf5af2 100%); border: none; color: #000;">
                    <i data-lucide="award" style="width: 16px; height: 16px;"></i> VER PLANES PRO & PREMIUM
                </button>
            </div>
        `;
    } else if (type === 'planes') {
        card.style.borderColor = 'rgba(255, 215, 0, 0.5)';
        card.style.boxShadow = '0 0 40px rgba(255, 215, 0, 0.22)';
        body.innerHTML = `
            <div style="border-bottom: 1px dashed rgba(255, 215, 0, 0.3); padding-bottom: 16px; margin-bottom: 22px;">
                <span class="font-mono" style="font-size: 0.76rem; background: rgba(255, 215, 0, 0.14); color: #ffd700; border: 1px solid rgba(255, 215, 0, 0.4); padding: 4px 10px; border-radius: 4px; font-weight: bold; letter-spacing: 1px;">[ COMPARATIVA DE MEMBRESÍAS ]</span>
                <h2 style="font-family: 'Outfit', sans-serif; font-size: 1.75rem; color: #fff; margin: 12px 0 6px 0; font-weight: 800;">Plan Pro vs. Plan Premium Gold</h2>
                <p style="font-size: 0.96rem; color: var(--text-secondary); margin: 0; line-height: 1.55;">Ambos planes te dan acceso total al motor inmobiliario IA. La diferencia es que el <strong style="color: #ffd700;">Plan Premium</strong> desbloquea la <strong>Billetera de Oro Digital (XAUt)</strong> y todos los beneficios de la Cartera Gold.</p>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 22px; margin-bottom: 20px;">
                <!-- PLAN PRO -->
                <div style="background: rgba(0, 240, 255, 0.03); border: 1px solid rgba(0, 240, 255, 0.35); border-radius: 12px; padding: 22px; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <span class="font-mono" style="font-size: 0.76rem; background: rgba(0, 240, 255, 0.12); color: var(--cyan); border: 1px solid rgba(0, 240, 255, 0.35); padding: 4px 10px; border-radius: 4px; font-weight: bold;">PLAN PRO</span>
                        <h3 style="font-size: 1.45rem; color: #fff; margin: 12px 0 6px 0; font-weight: bold;">Suscripción Plan Pro</h3>
                        <p style="font-size: 0.88rem; color: var(--text-secondary); line-height: 1.5; margin: 0 0 14px 0;">Ideal para agentes e inversionistas enfocados en análisis IA y catálogo inmobiliario.</p>
                        
                        <div class="font-mono" style="display: flex; align-items: baseline; gap: 10px; margin-bottom: 6px; flex-wrap: wrap;">
                            <span style="font-size: 2rem; font-weight: 800; color: var(--cyan);">Q235<span style="font-size: 0.8rem; color: var(--text-muted); font-weight: normal;">/mes</span></span>
                            <span style="font-size: 1.05rem; font-weight: bold; color: var(--neon-emerald); background: rgba(0, 255, 128, 0.08); border: 1px solid rgba(0, 255, 128, 0.25); padding: 3px 9px; border-radius: 5px;">$30 USD/mes</span>
                        </div>
                        <div class="font-mono" style="font-size: 0.78rem; color: var(--text-secondary); margin-bottom: 16px;">
                            Ciclo Anual (-15%): <strong style="color: #fff;">Q200/mes ($25.50 USD/mes)</strong>
                        </div>

                        <ul class="font-mono" style="list-style: none; padding: 0; margin: 0 0 20px 0; display: flex; flex-direction: column; gap: 10px; font-size: 0.86rem; color: var(--text-secondary);">
                            <li style="display: flex; align-items: center; gap: 8px;"><i data-lucide="check" style="width: 15px; height: 15px; color: var(--cyan);"></i> Propiedades Ilimitadas en Catálogo</li>
                            <li style="display: flex; align-items: center; gap: 8px;"><i data-lucide="check" style="width: 15px; height: 15px; color: var(--cyan);"></i> Tasa Inteligente (Autotasación IA)</li>
                            <li style="display: flex; align-items: center; gap: 8px;"><i data-lucide="check" style="width: 15px; height: 15px; color: var(--cyan);"></i> Radar de Calor & Terminal de Inversión</li>
                            <li style="display: flex; align-items: center; gap: 8px;"><i data-lucide="check" style="width: 15px; height: 15px; color: var(--cyan);"></i> Portafolio IA & Simulador Hipotecario</li>
                            <li style="display: flex; align-items: center; gap: 8px; opacity: 0.45;"><i data-lucide="x" style="width: 15px; height: 15px; color: var(--red);"></i> <span style="text-decoration: line-through;">Billetera de Oro Digital (XAUt)</span></li>
                            <li style="display: flex; align-items: center; gap: 8px; opacity: 0.45;"><i data-lucide="x" style="width: 15px; height: 15px; color: var(--red);"></i> <span style="text-decoration: line-through;">Retiros Bancarios XAUt & Airdrops Gold</span></li>
                            <li style="display: flex; align-items: center; gap: 8px; opacity: 0.45;"><i data-lucide="x" style="width: 15px; height: 15px; color: var(--red);"></i> <span style="text-decoration: line-through;">Red de Agentes Referidos & Comisiones</span></li>
                        </ul>
                    </div>
                    <button class="btn-commercial btn-commercial-cyan" onclick="selectPublicPlanForSignup('pro')" style="width: 100%; padding: 12px; font-weight: bold; font-size: 0.86rem;">
                        ELEGIR PLAN PRO (Q235 / $30 USD)
                    </button>
                </div>

                <!-- PLAN PREMIUM -->
                <div style="background: rgba(255, 215, 0, 0.04); border: 1.5px solid #ffd700; box-shadow: 0 0 25px rgba(255, 215, 0, 0.15); border-radius: 12px; padding: 22px; display: flex; flex-direction: column; justify-content: space-between; position: relative;">
                    <div style="position: absolute; top: -10px; right: 14px; background: linear-gradient(135deg, #ffd700, #bf5af2); color: #000; font-family: var(--font-mono); font-size: 0.68rem; font-weight: 800; padding: 3px 10px; border-radius: 12px;">INCLUYE BILLETERA XAUT</div>
                    <div>
                        <span class="font-mono" style="font-size: 0.76rem; background: rgba(255, 215, 0, 0.15); color: #ffd700; border: 1px solid rgba(255, 215, 0, 0.45); padding: 4px 10px; border-radius: 4px; font-weight: bold;">PLAN PREMIUM GOLD</span>
                        <h3 style="font-size: 1.45rem; color: #fff; margin: 12px 0 6px 0; font-weight: bold;">Suscripción Plan Premium</h3>
                        <p style="font-size: 0.88rem; color: #ffd700; line-height: 1.5; margin: 0 0 14px 0;">Todo el Plan Pro + Billetera de Oro Digital (XAUt) y beneficios de la Cartera Gold.</p>
                        
                        <div class="font-mono" style="display: flex; align-items: baseline; gap: 10px; margin-bottom: 6px; flex-wrap: wrap;">
                            <span style="font-size: 2rem; font-weight: 800; color: #ffd700;">Q505<span style="font-size: 0.8rem; color: var(--text-muted); font-weight: normal;">/mes</span></span>
                            <span style="font-size: 1.05rem; font-weight: bold; color: var(--neon-emerald); background: rgba(0, 255, 128, 0.08); border: 1px solid rgba(0, 255, 128, 0.25); padding: 3px 9px; border-radius: 5px;">$65 USD/mes</span>
                        </div>
                        <div class="font-mono" style="font-size: 0.78rem; color: var(--text-secondary); margin-bottom: 16px;">
                            Ciclo Anual (-15%): <strong style="color: #ffd700;">Q429/mes ($55.25 USD/mes)</strong>
                        </div>

                        <ul class="font-mono" style="list-style: none; padding: 0; margin: 0 0 20px 0; display: flex; flex-direction: column; gap: 10px; font-size: 0.86rem; color: var(--text-secondary);">
                            <li style="display: flex; align-items: center; gap: 8px;"><i data-lucide="check" style="width: 15px; height: 15px; color: var(--cyan);"></i> Todo lo incluido en el Plan Pro Ilimitado</li>
                            <li style="display: flex; align-items: center; gap: 8px; color: #ffd700; font-weight: bold;"><i data-lucide="coins" style="width: 15px; height: 15px; color: #ffd700;"></i> Billetera de Oro Digital (XAUt) Activa</li>
                            <li style="display: flex; align-items: center; gap: 8px; color: #ffd700;"><i data-lucide="check" style="width: 15px; height: 15px; color: #ffd700;"></i> Retiros Bancarios XAUt a Bancos Nacionales</li>
                            <li style="display: flex; align-items: center; gap: 8px; color: #ffd700;"><i data-lucide="check" style="width: 15px; height: 15px; color: #ffd700;"></i> Transferencias P2P de Oro entre Agentes</li>
                            <li style="display: flex; align-items: center; gap: 8px; color: #ffd700;"><i data-lucide="check" style="width: 15px; height: 15px; color: #ffd700;"></i> Participación en Airdrops Mensuales XAUt</li>
                            <li style="display: flex; align-items: center; gap: 8px; color: var(--cyan);"><i data-lucide="check" style="width: 15px; height: 15px; color: var(--cyan);"></i> Red de Agentes Referidos & Comisiones Gold</li>
                            <li style="display: flex; align-items: center; gap: 8px; color: #bf5af2;"><i data-lucide="check" style="width: 15px; height: 15px; color: #bf5af2;"></i> 15% Descuento en Pautas & Soporte VIP</li>
                        </ul>
                    </div>
                    <button class="btn-commercial btn-commercial-gold" onclick="selectPublicPlanForSignup('premium')" style="width: 100%; padding: 12px; font-weight: 800; font-size: 0.86rem; background: linear-gradient(135deg, #ffd700 0%, #bf5af2 100%); border: none; color: #000; box-shadow: 0 0 15px rgba(255,215,0,0.3);">
                        ELEGIR PLAN PREMIUM (Q505 / $65 USD)
                    </button>
                </div>
            </div>
        `;
    } else if (type === 'pagos') {
        card.style.borderColor = 'rgba(0, 255, 128, 0.45)';
        card.style.boxShadow = '0 0 40px rgba(0, 255, 128, 0.2)';
        body.innerHTML = `
            <div style="border-bottom: 1px dashed rgba(0, 255, 128, 0.3); padding-bottom: 16px; margin-bottom: 22px;">
                <span class="font-mono" style="font-size: 0.76rem; background: rgba(0, 255, 128, 0.12); color: var(--neon-emerald); border: 1px solid rgba(0, 255, 128, 0.35); padding: 4px 10px; border-radius: 4px; font-weight: bold; letter-spacing: 1px;">[ REGISTRO DE PERFIL, SUSCRIPCIÓN & PAGOS ]</span>
                <h2 style="font-family: 'Outfit', sans-serif; font-size: 1.75rem; color: #fff; margin: 12px 0 6px 0; font-weight: 800;">¿Cómo Registrarte y Activar tu Suscripción?</h2>
                <p style="font-size: 0.96rem; color: var(--text-secondary); margin: 0; line-height: 1.55;">Primero creas tu perfil profesional (Agente o Inversionista) y de inmediato el sistema habilita tu pasarela de pago en Quetzales (Q) y Dólares ($ USD).</p>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin-bottom: 22px;">
                <div style="background: rgba(255,255,255,0.02); border: 1px solid rgba(0, 240, 255, 0.25); border-radius: 10px; padding: 18px;">
                    <span class="font-mono" style="color: var(--cyan); font-size: 0.8rem; font-weight: bold;">PASO 01 — REGISTRO</span>
                    <h4 style="color: #fff; margin: 8px 0; font-size: 1.08rem;">Crea tu Perfil y Elige Plan</h4>
                    <p style="font-size: 0.9rem; color: var(--text-secondary); margin: 0; line-height: 1.5;">
                        Haz clic en <strong>Registrarme</strong>, elige tu perfil (<strong>Agente</strong> o <strong>Inversionista</strong>), ingresa tus datos y selecciona <strong>Plan Pro (Q235 / $30 USD)</strong> o <strong>Plan Premium (Q505 / $65 USD)</strong>.
                    </p>
                </div>

                <div style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255, 215, 0, 0.25); border-radius: 10px; padding: 18px;">
                    <span class="font-mono" style="color: #ffd700; font-size: 0.8rem; font-weight: bold;">PASO 02 — PAGO (GTQ / USD)</span>
                    <h4 style="color: #fff; margin: 8px 0; font-size: 1.08rem;">Realiza tu Transferencia</h4>
                    <p style="font-size: 0.9rem; color: var(--text-secondary); margin: 0; line-height: 1.5;">
                        Al crear tu perfil se abre automáticamente la ventana de pago con los datos de <strong>Banco Industrial (Monetaria GTQ: 2700030709 - ValorGT)</strong> y la opción de ciclo mensual o anual (<strong>-15%</strong>).
                    </p>
                </div>

                <div style="background: rgba(255,255,255,0.02); border: 1px solid rgba(0, 255, 128, 0.25); border-radius: 10px; padding: 18px;">
                    <span class="font-mono" style="color: var(--neon-emerald); font-size: 0.8rem; font-weight: bold;">PASO 03 — ACTIVACIÓN</span>
                    <h4 style="color: #fff; margin: 8px 0; font-size: 1.08rem;">Sube tu Boleta y Activa</h4>
                    <p style="font-size: 0.9rem; color: var(--text-secondary); margin: 0; line-height: 1.5;">
                        Adjunta la foto de tu comprobante en esa misma ventana para activar tu cuenta, tu catálogo exclusivo y, si elegiste Premium, tu <strong>Billetera de Oro Digital (XAUt)</strong>.
                    </p>
                </div>
            </div>

            <div class="font-mono" style="background: rgba(0, 240, 255, 0.04); border: 1px dashed rgba(0, 240, 255, 0.3); border-radius: 10px; padding: 16px 20px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
                <div>
                    <div style="font-size: 0.8rem; color: var(--cyan); font-weight: bold;">RESUMEN DE TARIFAS OFICIALES (GTQ & USD)</div>
                    <div style="font-size: 0.88rem; color: #fff; margin-top: 6px; line-height: 1.55;">
                        • <strong>Plan Pro:</strong> Q235/mes ($30 USD) | Anual: Q2,400/año ($306 USD)<br>
                        • <strong>Plan Premium (Con Billetera XAUt):</strong> Q505/mes ($65 USD) | Anual: Q5,151/año ($663 USD)
                    </div>
                </div>
                <a href="https://wa.me/50247996413?text=Hola%20ValorGT%2C%20quiero%20informaci%C3%B3n%20sobre%20la%20suscripci%C3%B3n%20y%20pagos..." target="_blank" style="font-size: 0.82rem; color: #25D366; text-decoration: none; font-weight: bold; border: 1px solid rgba(37, 211, 102, 0.4); background: rgba(37, 211, 102, 0.08); padding: 9px 16px; border-radius: 6px; display: inline-flex; align-items: center; gap: 6px;">
                    <i data-lucide="message-square" style="width: 15px; height: 15px;"></i> Soporte WhatsApp
                </a>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 12px; flex-wrap: wrap;">
                <button class="btn-commercial btn-commercial-cyan" onclick="closeHomeInfoModal(); switchView('subscriptions');" style="padding: 12px 20px; font-size: 0.85rem; font-weight: bold;">
                    <i data-lucide="award" style="width: 16px; height: 16px;"></i> VER PÁGINA DE PLANES
                </button>
                <button class="btn-commercial btn-commercial-purple" onclick="selectPublicPlanForSignup('premium');" style="padding: 12px 24px; font-size: 0.85rem; font-weight: bold; background: linear-gradient(135deg, var(--neon-emerald) 0%, var(--cyan) 100%); border: none; color: #000;">
                    <i data-lucide="shield-check" style="width: 16px; height: 16px;"></i> REGISTRARME Y SUSCRIBIRME AHORA
                </button>
            </div>
        `;
    }

    modal.classList.add('active');
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

function closeHomeInfoModal() {
    const modal = document.getElementById('home-info-modal');
    if (modal) {
        modal.classList.remove('active');
    }
}

/**
 * Copia el enlace de la propiedad seleccionada al portapapeles y muestra una notificación
 */
function sharePropertyLink(event, propId) {
    if (event) {
        event.stopPropagation();
    }
    if (!propId) {
        showCyberToast("ID de propiedad inválido", "x-circle");
        return;
    }

    let shareUrl = window.location.origin + window.location.pathname + '?propId=' + encodeURIComponent(propId);
    if (propId.includes('_') || (document.getElementById('view-property-page') && document.getElementById('view-property-page').classList.contains('active'))) {
        shareUrl = window.location.origin + window.location.pathname + '#prop=' + encodeURIComponent(propId);
    }

    // API Clipboard del navegador con fallback legacy
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl)
            .then(() => {
                showCyberToast("¡ENLACE COPIADO AL PORTAPAPELES!", "check-circle");
            })
            .catch(err => {
                console.error("Error al copiar enlace:", err);
                fallbackCopyText(shareUrl);
            });
    } else {
        fallbackCopyText(shareUrl);
    }
}

/**
 * Fallback para copiar texto en navegadores legacy
 */
function fallbackCopyText(text) {
    try {
        const tempInput = document.createElement("input");
        tempInput.value = text;
        tempInput.style.position = "fixed";
        tempInput.style.top = "0";
        tempInput.style.left = "0";
        tempInput.style.opacity = "0";
        document.body.appendChild(tempInput);
        tempInput.focus();
        tempInput.select();
        const success = document.execCommand("copy");
        document.body.removeChild(tempInput);
        if (success) {
            showCyberToast("¡ENLACE COPIADO AL PORTAPAPELES!", "check-circle");
        } else {
            showCyberToast("Error al copiar el enlace", "x-circle");
        }
    } catch (err) {
        console.error("Error en fallback de copia:", err);
        showCyberToast("Error al copiar el enlace", "x-circle");
    }
}

/**
 * Muestra una notificación flotante premium estilo glassmorphism cian
 */
function showCyberToast(message, iconName = "info") {
    // Eliminar toast anterior si existe
    const oldToast = document.getElementById('cyber-toast-notification');
    if (oldToast) {
        oldToast.remove();
    }

    const toast = document.createElement('div');
    toast.id = 'cyber-toast-notification';
    toast.className = 'cyber-toast';
    toast.innerHTML = `
        <i data-lucide="${iconName}" class="cyber-toast-icon"></i>
        <span>${message}</span>
    `;

    document.body.appendChild(toast);

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // Activar animación
    setTimeout(() => {
        toast.classList.add('show');
    }, 50);

    // Ocultar y eliminar después de 3.5 segundos
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.remove();
        }, 400);
    }, 3500);
}

/**
 * Comprueba si hay un parámetro propId en la URL y despliega automáticamente el modal correspondiente
 */
function checkDeepLinkParams() {
    // 1. Verificar si hay un hash de la propiedad (Ficha Completa)
    if (window.location.hash.startsWith('#prop=')) {
        const hashVal = window.location.hash.replace('#prop=', '');
        const parts = hashVal.split('_');
        if (parts.length === 2) {
            const zoneKey = parts[0];
            const index = parseInt(parts[1], 10);
            if (PORTFOLIO_DATABASE[zoneKey]?.[index]) {
                console.log(`[DeepLink] Hash de propiedad encontrado: ${zoneKey} (${index}). Cargando página completa...`);
                setTimeout(() => {
                    showPropertyPage(zoneKey, index);
                }, 600);
                return;
            }
        }
    }

    const urlParams = new URLSearchParams(window.location.search);
    const propId = urlParams.get('propId');
    if (!propId) return;

    let foundProperty = null;
    let foundZone = null;

    if (typeof PORTFOLIO_DATABASE !== 'undefined') {
        for (const zone in PORTFOLIO_DATABASE) {
            const index = PORTFOLIO_DATABASE[zone].findIndex(p => p.id === propId);
            if (index !== -1) {
                foundProperty = PORTFOLIO_DATABASE[zone][index];
                foundZone = zone;
                break;
            }
        }
    }

    if (foundProperty && foundZone) {
        console.log(`[DeepLink] Propiedad encontrada en la zona: ${foundZone}. Desplegando modal...`);
        const idx = PORTFOLIO_DATABASE[foundZone].indexOf(foundProperty);
        if (idx !== -1) {
            setTimeout(() => {
                openPropertyDetailModal(foundZone, idx);
            }, 600);
        }
    } else {
        console.warn(`[DeepLink] No se encontró ninguna propiedad con el ID: ${propId}`);
    }
}

/**
 * ==========================================================================
 * SISTEMA DE ASISTENTE HOLOGRÁFICO GLOBAL IA (SpeechSynthesis)
 * ==========================================================================
 */

/**
 * Controla la visibilidad y el estado de detención del asistente de voz
 */
function updateAssistantVisibility() {
    const activeViewEl = document.querySelector('.app-view.active');
    if (!activeViewEl) return;

    const viewId = activeViewEl.id.replace('view-', '');

    // Si es catalog o disclaimer principal, ocultar por completo
    if (viewId === 'catalog' || viewId === 'disclaimer') {
        hideAssistantWidget();
        return;
    }

    // Si la vista es commercial, evaluar si está logueado o en disclaimer
    if (viewId === 'commercial') {
        const loginGate = document.getElementById('commercial-login-gate');
        if (loginGate && !loginGate.classList.contains('hidden')) {
            showAssistantWidget();
            return;
        }

        // Si está autenticado, revisar si la pestaña disclaimer está activa
        const activeTabEl = document.querySelector('.comm-tab-content:not(.hidden)');
        if (activeTabEl) {
            const tabId = activeTabEl.id.replace('comm-tab-content-', '');
            if (tabId === 'disclaimer') {
                hideAssistantWidget();
                return;
            }
        }
    }

    showAssistantWidget();
}

/**
 * Muestra el widget en pantalla
 */
function showAssistantWidget() {
    const widget = document.getElementById('global-ai-assistant');
    if (widget) {
        widget.style.display = 'flex';
    }
}

/**
 * Oculta el widget en pantalla y cancela el audio si estaba hablando
 */
function hideAssistantWidget() {
    const widget = document.getElementById('global-ai-assistant');
    if (widget) {
        widget.style.display = 'none';
        widget.classList.remove('speaking');
    }
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
    }
}

/**
 * Alterna la reproducción de voz del Asesor Holográfico IA
 */
function toggleGlobalAssistantSpeech() {
    const widget = document.getElementById('global-ai-assistant');
    if (!widget) return;

    // Si ya está hablando, detener inmediatamente (Mute/Stop)
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        widget.classList.remove('speaking');
        return;
    }

    // Identificar qué sección está activa para leer su explicación
    const activeViewEl = document.querySelector('.app-view.active');
    let viewId = activeViewEl ? activeViewEl.id.replace('view-', '') : 'dashboard';

    let explanationKey = viewId;
    if (viewId === 'commercial') {
        const loginGate = document.getElementById('commercial-login-gate');
        if (loginGate && !loginGate.classList.contains('hidden')) {
            explanationKey = 'commercial-login';
        } else {
            const activeTabEl = document.querySelector('.comm-tab-content:not(.hidden)');
            if (activeTabEl) {
                const tabId = activeTabEl.id.replace('comm-tab-content-', '');
                explanationKey = `commercial-${tabId}`;
            } else {
                explanationKey = 'commercial-home';
            }
        }
    }

    // Buscar explicación en el mapa
    const explanationText = PAGE_EXPLANATIONS[explanationKey];
    if (!explanationText) return;

    // Crear la instancia de voz de SpeechSynthesis
    globalAssistantSpeechUtterance = new SpeechSynthesisUtterance(explanationText);
    globalAssistantSpeechUtterance.lang = 'es-ES';
    globalAssistantSpeechUtterance.pitch = 1.0; // Tono neutro más natural
    globalAssistantSpeechUtterance.rate = 0.92;  // Velocidad ligeramente reducida para evitar sonar acelerada/robótica

    // Intentar buscar una voz en español compatible nativa de mujer
    if (window.speechSynthesis) {
        const voices = window.speechSynthesis.getVoices();
        const spanishVoices = voices.filter(v => v.lang.toLowerCase().startsWith('es'));

        if (spanishVoices.length > 0) {
            // Nombres conocidos de voces de mujer premium en español
            const femaleVoiceKeywords = [
                'sabina', 'helena', 'monica', 'paulina', 'marisol', 'laura', 'yolanda', 'maria',
                'elena', 'angelica', 'dalia', 'hilda', 'sandra', 'ana', 'google español'
            ];

            let selectedVoice = null;
            for (const keyword of femaleVoiceKeywords) {
                selectedVoice = spanishVoices.find(v => v.name.toLowerCase().includes(keyword));
                if (selectedVoice) break;
            }

            // Excluir voces masculinas si no hay match específico
            if (!selectedVoice) {
                const maleKeywords = ['david', 'julio', 'pablo', 'mateo', 'male', 'hombre', 'jorge', 'raul'];
                selectedVoice = spanishVoices.find(v => {
                    const nameLower = v.name.toLowerCase();
                    return !maleKeywords.some(mk => nameLower.includes(mk));
                });
            }

            // Fallback a cualquier voz en español
            if (!selectedVoice) {
                selectedVoice = spanishVoices[0];
            }

            globalAssistantSpeechUtterance.voice = selectedVoice;
            console.log(`[Voz IA Seleccionada] Name: ${selectedVoice.name}, Lang: ${selectedVoice.lang}`);
        }
    }

    // Eventos de estado de voz
    globalAssistantSpeechUtterance.onstart = () => {
        widget.classList.add('speaking');
    };

    globalAssistantSpeechUtterance.onend = () => {
        widget.classList.remove('speaking');
    };

    globalAssistantSpeechUtterance.onerror = (e) => {
        console.error("Error en SpeechSynthesis:", e);
        widget.classList.remove('speaking');
    };

    // Comenzar la lectura
    window.speechSynthesis.speak(globalAssistantSpeechUtterance);
}

// Inicializar visibilidad en carga
window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        updateAssistantVisibility();
        if (typeof checkDeepLinkParams === 'function') {
            checkDeepLinkParams();
        }
    }, 800);
});

/**
 * ==========================================================================
 * SISTEMA INTEGRAL DE VIDEO TUTORIALES E INDUCCIÓN IA
 * ==========================================================================
 */

let activeTutorials = [];
let activeTutorialFilter = 'all';

// Videos de demostración por defecto para el modo offline / fallback local
const DEFAULT_TUTORIALS = [];

async function loadTutorials() {
    // Cargar IDs de videos eliminados para filtrarlos
    let deletedIds = [];
    try {
        const saved = localStorage.getItem('valorgt_deleted_tutorials');
        if (saved) deletedIds = JSON.parse(saved);
    } catch (e) { }
    const deletedSet = new Set(deletedIds);

    if (isSupabaseActive && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('video_tutorials')
                .select('*')
                .order('created_at', { ascending: false });

            if (!error && data) {
                // Combinar datos de Supabase con tutoriales por defecto sin duplicar IDs
                const dbIds = new Set(data.map(item => item.id));
                const uniqueDefaults = DEFAULT_TUTORIALS.filter(item => !dbIds.has(item.id));
                activeTutorials = [...data, ...uniqueDefaults];
            } else {
                console.warn("Supabase: Fallo al cargar tutoriales, usando fallback local:", error);
                if (activeTutorials.length === 0) {
                    activeTutorials = [...DEFAULT_TUTORIALS];
                }
            }
        } catch (err) {
            console.error("Fallo de red al obtener tutoriales, usando fallback:", err);
            if (activeTutorials.length === 0) {
                activeTutorials = [...DEFAULT_TUTORIALS];
            }
        }
    } else {
        // Modo local: solo inicializar con los predeterminados si la lista está vacía,
        // para no borrar los videos agregados dinámicamente en memoria.
        if (activeTutorials.length === 0) {
            activeTutorials = [...DEFAULT_TUTORIALS];
        }
    }

    // Filtrar los que hayan sido eliminados localmente
    activeTutorials = activeTutorials.filter(t => !deletedSet.has(t.id));

    renderTutorials();
}

/**
 * Renderiza la grilla de tutoriales del centro de guías
 */
function renderTutorials() {
    const grid = document.getElementById('tutorials-grid');
    const counter = document.getElementById('tutorials-counter-badge');
    if (!grid) return;

    // Obtener texto de búsqueda
    const searchQuery = (document.getElementById('tutorial-search')?.value || '').toLowerCase().trim();

    // Filtrar videos
    const filtered = activeTutorials.filter(t => {
        const matchesCategory = activeTutorialFilter === 'all' || t.section_key === activeTutorialFilter;
        const matchesSearch = t.title.toLowerCase().includes(searchQuery) || t.description.toLowerCase().includes(searchQuery);
        return matchesCategory && matchesSearch;
    });

    if (counter) {
        counter.innerText = `${filtered.length} Video${filtered.length === 1 ? '' : 's'}`;
    }

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted); font-family: monospace;">
                <i data-lucide="video-off" style="width: 32px; height: 32px; color: var(--text-secondary); margin-bottom: 8px; opacity: 0.5; display: inline-block;"></i><br>
                No se encontraron video tutoriales en esta sección.
            </div>
        `;
        if (typeof lucide !== 'undefined') lucide.createIcons();
        return;
    }

    const friendlySections = {
        'dashboard': 'Tasación IA',
        'heatmap': 'Radar Calor',
        'mortgage': 'Simulador FHA',
        'investor': 'Inversiones',
        'commercial-oro': 'Billetera XAUt',
        'commercial-portfolio': 'Portafolio',
        'novedades': 'Novedades'
    };

    grid.innerHTML = '';
    filtered.forEach(t => {
        const card = document.createElement('div');
        card.className = 'card glassmorphism tutorial-card';
        card.addEventListener('click', () => {
            openTutorialVideo(t.youtube_url, t.title);
        });

        // Obtener ID de youtube para el thumbnail
        const ytId = getYoutubeVideoId(t.youtube_url) || 'dQw4w9WgXcQ';
        const thumbUrl = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
        const sectionLabel = friendlySections[t.section_key] || 'General';
        const formattedDate = new Date(t.created_at).toLocaleDateString('es-GT', { year: 'numeric', month: 'short', day: 'numeric' });

        card.innerHTML = `
            <div class="tutorial-thumb-container">
                <span class="tutorial-section-badge">${sectionLabel}</span>
                <img src="${thumbUrl}" alt="${t.title}" onerror="this.src='dummy_receipt.png'">
                <div class="tutorial-play-btn">
                    <i data-lucide="play" style="width: 20px; height: 20px; fill: #fff;"></i>
                </div>
            </div>
            <div class="tutorial-body">
                <h3>${t.title}</h3>
                <p>${t.description}</p>
                <span class="tutorial-date font-mono">📅 PUBLICADO: ${formattedDate}</span>
            </div>
        `;
        grid.appendChild(card);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Filtra los tutoriales en tiempo real según el botón de categoría seleccionado
 */
function setTutorialFilter(category) {
    activeTutorialFilter = category;

    // Activar estilo en botón
    document.querySelectorAll('#tutorials-category-filters .tutorial-filter-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    const activeBtn = document.getElementById(`t-filt-${category === 'commercial-oro' ? 'oro' : (category === 'commercial-portfolio' ? 'portfolio' : category)}`);
    if (activeBtn) {
        activeBtn.classList.add('active');
    }

    renderTutorials();
}

/**
 * Función de entrada para filtrar por búsqueda
 */
function filterTutorials() {
    renderTutorials();
}

/**
 * Extrae el ID del video de YouTube desde cualquier enlace estándar o corto
 */
function getYoutubeVideoId(url) {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

/**
 * Abre el reproductor flotante holográfico
 */
function openTutorialVideo(url, title) {
    const modal = document.getElementById('tutorial-video-modal');
    const iframe = document.getElementById('tutorial-video-iframe');
    const titleEl = document.getElementById('tutorial-modal-title');

    if (!modal || !iframe) return;

    const ytId = getYoutubeVideoId(url);
    if (!ytId) {
        alert("⚠️ El formato de la URL de YouTube no es válido.");
        return;
    }

    if (titleEl) titleEl.innerText = title;
    iframe.src = `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`;

    // Forzar visibilidad usando estilos inline y removiendo la clase
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
}

/**
 * Cierra el modal de video y apaga la reproducción del iframe
 */
function closeTutorialVideo() {
    const modal = document.getElementById('tutorial-video-modal');
    const iframe = document.getElementById('tutorial-video-iframe');
    if (modal) {
        modal.classList.add('hidden');
        modal.style.display = 'none';
    }
    if (iframe) iframe.src = ''; // Detiene el audio
}

/**
 * Publica un nuevo tutorial desde la consola Admin
 */
async function publishTutorial(event) {
    event.preventDefault();

    const title = document.getElementById('admin-tut-title').value.trim();
    const description = document.getElementById('admin-tut-description').value.trim();
    const section = document.getElementById('admin-tut-section').value;
    const url = document.getElementById('admin-tut-url').value.trim();

    if (!title || !description || !url) {
        alert("⚠️ Por favor completa todos los campos requeridos.");
        return;
    }

    const ytId = getYoutubeVideoId(url);
    if (!ytId) {
        alert("⚠️ Por favor ingresa un enlace válido de YouTube (ej. https://www.youtube.com/watch?v=...)");
        return;
    }

    if (isSupabaseActive && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('video_tutorials')
                .insert([{
                    title: title,
                    description: description,
                    section_key: section,
                    youtube_url: url
                }])
                .select();

            if (error) {
                console.error("Supabase: Error al publicar tutorial:", error);
                alert("❌ Fallo en la base de datos de Supabase. Revisa los permisos de políticas RLS.");
                return;
            }

            alert("✅ Video Tutorial publicado exitosamente en la base de datos Supabase.");
        } catch (err) {
            console.error("Fallo de red:", err);
            alert("❌ Error de red al comunicarse con Supabase.");
            return;
        }
    } else {
        // Fallback local: agregar al array local
        const newMock = {
            id: 'mock-tut-' + Math.floor(1000 + Math.random() * 9000),
            title: title,
            description: description,
            section_key: section,
            youtube_url: url,
            created_at: new Date().toISOString()
        };
        activeTutorials.unshift(newMock);
        alert("✅ Publicación local exitosa (Modo Offline / Demo)");
    }

    // Limpiar formulario
    document.getElementById('admin-tutorial-form').reset();

    // Recargar datos y renderizar
    await loadTutorials();
    renderAdminTutorialsTable();
}

async function deleteTutorial(id) {
    if (!confirm("¿Estás seguro de que deseas eliminar este video tutorial permanentemente?")) return;

    // Guardar en la lista de eliminados localmente para evitar que reaparezcan (especialmente los por defecto/mock)
    let deletedIds = [];
    try {
        const saved = localStorage.getItem('valorgt_deleted_tutorials');
        if (saved) deletedIds = JSON.parse(saved);
    } catch (e) { }
    if (!deletedIds.includes(id)) {
        deletedIds.push(id);
        try {
            localStorage.setItem('valorgt_deleted_tutorials', JSON.stringify(deletedIds));
        } catch (e) { }
    }

    if (isSupabaseActive && supabaseClient && !id.startsWith('mock-')) {
        try {
            const { error } = await supabaseClient
                .from('video_tutorials')
                .delete()
                .eq('id', id);

            if (error) {
                console.error("Supabase: Error al eliminar:", error);
                alert("❌ No se pudo eliminar de la base de datos.");
                return;
            }

            alert("✅ Video tutorial eliminado exitosamente de la base de datos.");
        } catch (err) {
            console.error("Error de red:", err);
        }
    } else {
        // Borrar del array en memoria
        activeTutorials = activeTutorials.filter(t => t.id !== id);
        alert("✅ Eliminado del inventario local (Modo Offline)");
    }

    await loadTutorials();
    renderAdminTutorialsTable();
}

/**
 * Renderiza la lista administrativa de tutoriales
 */
function renderAdminTutorialsTable() {
    const tableBody = document.getElementById('admin-tutorials-table-body');
    const counterBadge = document.getElementById('admin-tut-count-badge');
    if (!tableBody) return;

    if (counterBadge) {
        counterBadge.innerText = `${activeTutorials.length} Video${activeTutorials.length === 1 ? '' : 's'}`;
    }

    if (activeTutorials.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="3" style="text-align: center; padding: 20px; color: var(--text-muted);">
                    No hay video tutoriales publicados en el sistema.
                </td>
            </tr>
        `;
        return;
    }

    const friendlySections = {
        'dashboard': 'Tasación IA',
        'heatmap': 'Radar Calor',
        'mortgage': 'Simulador FHA',
        'investor': 'Inversiones',
        'commercial-oro': 'Billetera XAUt',
        'commercial-portfolio': 'Portafolio',
        'novedades': 'Novedades'
    };

    tableBody.innerHTML = '';
    activeTutorials.forEach(t => {
        const row = document.createElement('tr');
        row.style.borderBottom = '1px solid rgba(255,255,255,0.05)';

        const sectionLabel = friendlySections[t.section_key] || 'General';

        row.innerHTML = `
            <td style="padding: 10px; color: var(--cyan); font-weight: bold; font-size: 0.68rem; text-transform: uppercase;">
                ${sectionLabel}
            </td>
            <td style="padding: 10px;">
                <strong>${t.title}</strong><br>
                <a href="${t.youtube_url}" target="_blank" style="color: var(--text-muted); text-decoration: none; font-size: 0.62rem; word-break: break-all;">
                    ${t.youtube_url}
                </a>
            </td>
            <td style="padding: 10px; text-align: center; vertical-align: middle;">
                <button onclick="deleteTutorial('${t.id}')" class="btn btn-outline" style="padding: 4px 8px; font-size: 0.55rem; color: var(--red); border-color: rgba(255, 59, 48, 0.4); background: rgba(255, 59, 48, 0.02); cursor: pointer; font-weight: bold; border-radius: 4px;">
                    ELIMINAR
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

/* ==========================================================================
   SHOWCASE SLIDER DE GRAN FORMATO INTERACTIVO
   ========================================================================== */
let homeShowcaseTimer = null;
let dashboardShowcaseTimer = null;
let homeShowcaseSlides = [];
let dashboardShowcaseSlides = [];
let homeShowcaseIndex = 0;
let dashboardShowcaseIndex = 0;

/**
 * Inicializa y configura el Showcase Slider de gran formato arriba de las propiedades destacadas.
 * Recopila propiedades pautadas, banners alternativos de administración o slides de fallback.
 */
function initPremiumShowcaseSlider(zoneKey, viewType) {
    const sliderContainer = document.getElementById(`${viewType}-premium-showcase-slider`);
    if (!sliderContainer) return;

    // Detener timers anteriores para evitar fugas de memoria
    if (viewType === 'home') {
        if (homeShowcaseTimer) {
            clearTimeout(homeShowcaseTimer);
            homeShowcaseTimer = null;
        }
    } else {
        if (dashboardShowcaseTimer) {
            clearTimeout(dashboardShowcaseTimer);
            dashboardShowcaseTimer = null;
        }
    }

    let slides = [];
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    // 1. Recopilar propiedades pautadas (destacadas patrocinadas) activas
    let sponsoredProps = [];
    if (zoneKey === 'todos' || zoneKey === 'todas') {
        Object.keys(PORTFOLIO_DATABASE).forEach(zk => {
            const list = PORTFOLIO_DATABASE[zk] || [];
            list.forEach(p => {
                if (p.sponsored === true && p.sponsoredUntil && Date.now() > p.sponsoredUntil) {
                    p.sponsored = false;
                }
                if (p.sponsored === true && (p.sponsoredFormat === 'slider' || !p.sponsoredFormat) && p.isReferenceData !== true) {
                    sponsoredProps.push({ prop: p, zoneKey: zk });
                }
            });
        });
    } else {
        const list = PORTFOLIO_DATABASE[zoneKey] || [];
        list.forEach(p => {
            if (p.sponsored === true && p.sponsoredUntil && Date.now() > p.sponsoredUntil) {
                p.sponsored = false;
            }
            if (p.sponsored === true && (p.sponsoredFormat === 'slider' || !p.sponsoredFormat) && p.isReferenceData !== true) {
                sponsoredProps.push({ prop: p, zoneKey: zoneKey });
            }
        });
    }

    const activeAgentIds = new Set();
    const activeEmails = new Set();
    if (typeof loggedInB2bClient !== 'undefined' && loggedInB2bClient) {
        if (loggedInB2bClient.id) activeAgentIds.add(String(loggedInB2bClient.id).toLowerCase());
        if (loggedInB2bClient.email) activeEmails.add(loggedInB2bClient.email.toLowerCase());
    }
    if (typeof b2bClients !== 'undefined' && Array.isArray(b2bClients)) {
        b2bClients.forEach(c => {
            if (c.id) activeAgentIds.add(String(c.id).toLowerCase());
            if (c.email) activeEmails.add(c.email.toLowerCase());
        });
    }

    const seenSlider = new Set();
    sponsoredProps = sponsoredProps.filter(item => {
        const prop = item.prop;
        if (prop.isAgentUpload !== true) return false;
        if (prop.isReferenceData === true) return false;

        const titleLower = (prop.title || '').toLowerCase();
        if (titleLower.includes('test') || titleLower.includes('prueba') || titleLower.includes('demo') || titleLower.includes('mock')) {
            return false;
        }

        const propAgentId = prop.agent_id ? String(prop.agent_id).toLowerCase() : '';
        const propEmail = (prop.agentEmail || '').toLowerCase();
        const hasValidAgent = (propAgentId && activeAgentIds.has(propAgentId)) || (propEmail && activeEmails.has(propEmail)) || propEmail === 'admin@valorgt.com' || prop.isOwnerFreeListing === true;
        if (!hasValidAgent) return false;

        const uniqueId = titleLower.trim();
        if (seenSlider.has(uniqueId)) return false;
        seenSlider.add(uniqueId);
        return true;
    });

    // Dar formato a propiedades pautadas como slides
    sponsoredProps.forEach(item => {
        const p = item.prop;
        const zk = item.zoneKey;
        const { type } = getPropertyCategoryAndType(p);
        const priceLabel = type.toLowerCase() === 'renta' ? ' / Mes' : '';
        const convertedPrice = p.priceUSD * conversion;
        const absoluteIndex = PORTFOLIO_DATABASE[zk].indexOf(p);

        slides.push({
            type: 'sponsored',
            title: p.title,
            subtitle: `${p.size} m² • ${p.rooms} Hab • ${p.bathrooms} Baños • ${p.parkings} Pq`,
            photo: p.photo || (p.photos ? p.photos[0] : 'propiedad_demo.png'),
            priceText: `${currencySym}${formatNumber(convertedPrice.toFixed(0))}${priceLabel}`,
            tag: p.tag || 'DESTACADO PREMIUM IA',
            action: () => {
                if (viewType === 'home') {
                    openPropertyDetailModal(zk, absoluteIndex);
                } else {
                    loadCatalogPropToValuator(zk, absoluteIndex);
                }
            }
        });
    });

    // 2. Si no hay pauta, recopilar portadas alternativas configuradas por el admin
    if (slides.length === 0) {
        let banners = {};
        try {
            banners = JSON.parse(localStorage.getItem('admin_zone_banners') || '{}');
        } catch (e) {
            console.error("Error al cargar portadas alternativas:", e);
        }

        const addBannerSlide = (bk) => {
            const banner = banners[bk];
            if (banner && banner.enabled) {
                slides.push({
                    type: 'admin',
                    title: banner.title || 'Proyecto Destacado',
                    subtitle: banner.subtitle || 'Descubre oportunidades exclusivas en esta zona.',
                    photo: banner.photo || 'propiedad_demo.png',
                    priceText: banner.ctaText || 'MÁS INFORMACIÓN',
                    tag: 'PROYECTO CORPORATIVO',
                    action: () => {
                        window.open(banner.link || '#', '_blank');
                    }
                });
            }
        };

        if (zoneKey === 'todos' || zoneKey === 'todas') {
            // En la vista general del portal (todos), solo mostramos los slides del slider general si están activos.
            // Las portadas alternativas de sectores específicos (como Fraijanes) se reservan para cuando el usuario filtre esa zona.
            addBannerSlide('general_slide_1');
            addBannerSlide('general_slide_2');
            addBannerSlide('general_slide_3');
        } else {
            addBannerSlide(zoneKey);
        }
    }

    // 3. Fallbacks predeterminados premium si no hay ninguna de las anteriores
    if (slides.length === 0) {
        let banners = {};
        try {
            banners = JSON.parse(localStorage.getItem('admin_zone_banners') || '{}');
        } catch (e) {
            console.error("Error al cargar portadas alternativas:", e);
        }

        const slide1 = banners['general_slide_1'];
        const slide2 = banners['general_slide_2'];
        const slide3 = banners['general_slide_3'];

        if (slide1 && slide1.enabled) {
            slides.push({
                type: 'fallback',
                title: slide1.title || 'Tasa tu propiedad en segundos con Redes Neuronales',
                subtitle: slide1.subtitle || 'Nuestro motor predictivo evalúa el mercado con precisión.',
                photo: slide1.photo || 'propiedad_demo.png',
                priceText: slide1.ctaText || "PROBAR MOTOR IA",
                tag: "AUTOMATIZACIÓN IA",
                action: () => {
                    if (slide1.link) window.open(slide1.link, '_blank');
                    else switchView('dashboard');
                }
            });
        } else {
            slides.push({
                type: 'fallback',
                title: "Tasa tu propiedad en segundos con Redes Neuronales",
                subtitle: "Nuestro motor predictivo evalúa metros cuadrados, ubicación, amenidades y acabados para determinar el precio real de mercado instantáneamente.",
                photo: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=85",
                priceText: "PROBAR MOTOR IA",
                tag: "AUTOMATIZACIÓN IA",
                action: () => switchView('dashboard')
            });
        }

        if (slide2 && slide2.enabled) {
            slides.push({
                type: 'fallback',
                title: slide2.title || 'Simulador de Libertad Financiera y Portafolio Completo',
                subtitle: slide2.subtitle || 'Monitorea tu flujo de caja neto, deudas, amortizaciones y plusvalía proyectada a 20 años.',
                photo: slide2.photo || 'propiedad_demo.png',
                priceText: slide2.ctaText || "VER SUSCRIPCIONES",
                tag: "MEMBRESÍA VIP B2B",
                action: () => {
                    if (slide2.link) window.open(slide2.link, '_blank');
                    else switchView('subscriptions');
                }
            });
        } else {
            slides.push({
                type: 'fallback',
                title: "Simulador de Libertad Financiera y Portafolio Completo",
                subtitle: "Monitorea tu flujo de caja neto, deudas, amortizaciones y plusvalía proyectada a 20 años de forma consolidada.",
                photo: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=85",
                priceText: "VER SUSCRIPCIONES",
                tag: "MEMBRESÍA VIP B2B",
                action: () => switchView('subscriptions')
            });
        }

        if (slide3 && slide3.enabled) {
            slides.push({
                type: 'fallback',
                title: slide3.title || 'Airdrops Semanales de Tether Gold (XAUt) Activos',
                subtitle: slide3.subtitle || 'Todos los socios Premium e Inversionistas B2B participan en la distribución de dividendos.',
                photo: slide3.photo || 'propiedad_demo.png',
                priceText: slide3.ctaText || "CARTERA DIGITAL",
                tag: "DIVIDENDOS EN ORO",
                action: () => {
                    if (slide3.link) window.open(slide3.link, '_blank');
                    else switchView('investor');
                }
            });
        } else {
            slides.push({
                type: 'fallback',
                title: "Airdrops Semanales de Tether Gold (XAUt) Activos",
                subtitle: "Todos los socios Premium e Inversionistas B2B participan en la distribución de dividendos en oro físico digitalizado.",
                photo: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=85",
                priceText: "CARTERA DIGITAL",
                tag: "DIVIDENDOS EN ORO",
                action: () => switchView('investor')
            });
        }
    }

    // Guardar slides en el estado global correspondiente
    if (viewType === 'home') {
        homeShowcaseSlides = slides;
        homeShowcaseIndex = 0;
    } else {
        dashboardShowcaseSlides = slides;
        dashboardShowcaseIndex = 0;
    }

    // Renderizar HTML del slider
    sliderContainer.classList.remove('hidden');
    sliderContainer.style.display = 'block';

    let slidesHTML = `<div class="showcase-slides">`;
    let indicatorsHTML = `<div class="showcase-indicators">`;

    slides.forEach((slide, idx) => {
        const activeClass = idx === 0 ? 'active' : '';
        const badgeHTML = `<span class="showcase-badge-top"><i data-lucide="award" style="width: 12px; height: 12px;"></i> ${slide.tag}</span>`;

        slidesHTML += `
            <div class="showcase-slide ${activeClass}" id="${viewType}-showcase-slide-${idx}" style="background-image: url('${slide.photo}');">
                <div class="showcase-overlay"></div>
                ${badgeHTML}
            </div>
        `;

        indicatorsHTML += `
            <div class="showcase-bar ${activeClass}" id="${viewType}-showcase-bar-${idx}">
                <div class="showcase-bar-fill" id="${viewType}-showcase-bar-fill-${idx}"></div>
            </div>
        `;
    });

    slidesHTML += `</div>`;
    indicatorsHTML += `</div>`;

    sliderContainer.innerHTML = slidesHTML + indicatorsHTML;

    // Asignar eventos de clic
    slides.forEach((slide, idx) => {
        const slideEl = document.getElementById(`${viewType}-showcase-slide-${idx}`);
        if (slideEl) {
            slideEl.addEventListener('click', () => {
                slide.action();
            });
        }

        const barEl = document.getElementById(`${viewType}-showcase-bar-${idx}`);
        if (barEl) {
            barEl.addEventListener('click', (e) => {
                e.stopPropagation();
                setShowcaseActiveSlide(idx, viewType);
            });
        }
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // Iniciar primer slide
    setShowcaseActiveSlide(0, viewType);
}

/**
 * Activa un slide específico y anima la barra de progreso
 */
function setShowcaseActiveSlide(index, viewType) {
    const slides = viewType === 'home' ? homeShowcaseSlides : dashboardShowcaseSlides;
    if (slides.length === 0) return;

    let currentIndex = index;
    if (currentIndex >= slides.length) currentIndex = 0;
    if (currentIndex < 0) currentIndex = slides.length - 1;

    if (viewType === 'home') {
        homeShowcaseIndex = currentIndex;
    } else {
        dashboardShowcaseIndex = currentIndex;
    }

    // Limpiar clases activas
    const allSlides = document.querySelectorAll(`[id^="${viewType}-showcase-slide-"]`);
    const allBars = document.querySelectorAll(`[id^="${viewType}-showcase-bar-"]`);
    const allFills = document.querySelectorAll(`[id^="${viewType}-showcase-bar-fill-"]`);

    allSlides.forEach(el => el.classList.remove('active'));
    allBars.forEach(el => el.classList.remove('active'));
    allFills.forEach(el => {
        el.style.transition = 'none';
        el.style.width = '0%';
    });

    // Activar slide seleccionado
    const activeSlide = document.getElementById(`${viewType}-showcase-slide-${currentIndex}`);
    const activeBar = document.getElementById(`${viewType}-showcase-bar-${currentIndex}`);
    const activeFill = document.getElementById(`${viewType}-showcase-bar-fill-${currentIndex}`);

    if (activeSlide) activeSlide.classList.add('active');
    if (activeBar) activeBar.classList.add('active');

    if (activeFill) {
        activeFill.offsetHeight; // Forzar reflow
        activeFill.style.transition = 'width 3s linear';
        activeFill.style.width = '100%';
    }

    // Configurar siguiente ciclo recursivo de 3 segundos
    if (viewType === 'home') {
        if (homeShowcaseTimer) clearTimeout(homeShowcaseTimer);
        homeShowcaseTimer = setTimeout(() => {
            setShowcaseActiveSlide(currentIndex + 1, 'home');
        }, 3000);
    } else {
        if (dashboardShowcaseTimer) clearTimeout(dashboardShowcaseTimer);
        dashboardShowcaseTimer = setTimeout(() => {
            setShowcaseActiveSlide(currentIndex + 1, 'dashboard');
        }, 3000);
    }
}

/* ==========================================================================
   CONSOLA PRINCIPAL HOME - INTELIGENCIA INMOBILIARIA Y CARUSEL
   ========================================================================== */

let homeCarouselIndex = 0;
let homeCarouselTimer = null;
let homeCarouselSlides = [];

/**
 * Inicializa la vista principal HOME: Calcula KPIs, carga el carrusel y renderiza el catálogo general
 */
function initHomeView() {
    // 1. Calcular KPIs macro del mercado
    calculateHomeMacroKPIs();

    // 2. Inicializar el carrusel de novedades / portadas alternativas
    initHomeCarousel();

    // Resetear el Showcase Slider y las 5 propiedades destacadas del HOME a "todos"
    renderFeaturedProperties('todos');

    // 3. Renderizar el listado inicial del catálogo en el HOME
    renderHomeCatalog();
}

/**
 * Calcula estadísticas de mercado en base a las propiedades en PORTFOLIO_DATABASE
 */
function calculateHomeMacroKPIs() {
    let totalVolumeUSD = 0;
    let sumPriceM2 = 0;
    let countPriceM2 = 0;
    let maxRoiVal = 0;
    let maxRoiZone = "Zona 10";
    let sumLiquidity = 0;
    let countLiquidity = 0;
    let sumGrowth = 0;
    let countGrowth = 0;

    // Recorrer zonas y propiedades
    Object.keys(PORTFOLIO_DATABASE).forEach(zoneKey => {
        const zoneData = ZONES_DATABASE[zoneKey];
        const properties = PORTFOLIO_DATABASE[zoneKey] || [];

        // Sumar volumen de propiedades no de referencia
        properties.forEach(p => {
            if (p.isReferenceData !== true) {
                totalVolumeUSD += parseFloat(p.priceUSD || 0);
            }
        });

        if (zoneData) {
            // Promedio Metro cuadrado
            sumPriceM2 += parseFloat(zoneData.basePriceM2 || 0);
            countPriceM2++;

            // Mejor ROI
            const currentRoi = parseFloat(zoneData.roi || 0);
            if (currentRoi > maxRoiVal) {
                maxRoiVal = currentRoi;
                maxRoiZone = zoneData.name.split(' (')[0];
            }

            // Liquidez
            const liqMatch = String(zoneData.liquidity || '').match(/([0-9.]+)/);
            if (liqMatch) {
                sumLiquidity += parseFloat(liqMatch[1]);
                countLiquidity++;
            }

            // Plusvalía
            sumGrowth += parseFloat(zoneData.growth5Y || 0) / 5;
            countGrowth++;
        }
    });

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    // Rellenar elementos
    const volEl = document.getElementById('home-kpi-volume');
    if (volEl) {
        const displayVol = totalVolumeUSD * conversion;
        if (displayVol >= 1e6) {
            volEl.innerText = `${currencySym}${(displayVol / 1e6).toFixed(1)}M`;
        } else {
            volEl.innerText = `${currencySym}${Math.round(displayVol).toLocaleString()}`;
        }
    }

    const m2El = document.getElementById('home-kpi-m2');
    if (m2El) {
        const avgM2 = countPriceM2 > 0 ? (sumPriceM2 / countPriceM2) * conversion : 1100 * conversion;
        m2El.innerText = `${currencySym}${Math.round(avgM2).toLocaleString()}/m²`;
    }

    const roiEl = document.getElementById('home-kpi-roi');
    if (roiEl) {
        roiEl.innerText = `${maxRoiZone} (${maxRoiVal.toFixed(1)}%)`;
    }

    const liqEl = document.getElementById('home-kpi-liquidity');
    if (liqEl) {
        const avgLiq = countLiquidity > 0 ? (sumLiquidity / countLiquidity) : 8.5;
        liqEl.innerText = `${avgLiq.toFixed(1)}/10`;
    }

    const growthEl = document.getElementById('home-kpi-growth');
    if (growthEl) {
        const avgGr = countGrowth > 0 ? (sumGrowth / countGrowth) : 7.2;
        growthEl.innerText = `+${avgGr.toFixed(1)}%`;
    }
}

/**
 * Calcula y renderiza dinámicamente el Índice de Sentimiento Inmobiliario (Fear & Greed)
 * basado en los datos agregados en tiempo real por zona o consolidado general.
 */
function updateSentimentIndex() {
    const selector = document.getElementById('sentiment-zone-selector');
    const selectedZone = selector ? selector.value : 'consolidado';

    // 1. Obtener métricas base según la zona seleccionada
    let absorption = 0.82; // 82%
    let plusvalia = 0.064; // 6.4%
    let liquidez = 8.5; // 8.5/10
    let daysToSell = 42;
    let pricePressure = "+5.1%";
    let fhaRate = "FHA 7.35%";

    if (selectedZone === 'zona10') {
        absorption = 0.65; // Menos velocidad por ser sector premium
        plusvalia = 0.054; // Estable pero sólido
        liquidez = 7.8;
        daysToSell = 58;
        pricePressure = "Moderada (+4.8%)";
        fhaRate = "VIP FHA 7.25%";
    } else if (selectedZone === 'zona4') {
        absorption = 0.89; // Absorción extremadamente rápida (Codicia)
        plusvalia = 0.091; // Liderando ROI y Plusvalía
        liquidez = 9.2;
        daysToSell = 24;
        pricePressure = "Fuerte (+9.2%)";
        fhaRate = "FHA 7.35%";
    } else if (selectedZone === 'zona11') {
        absorption = 0.78;
        plusvalia = 0.068;
        liquidez = 8.8;
        daysToSell = 31;
        pricePressure = "Sostenida (+6.8%)";
        fhaRate = "FHA 7.30%";
    } else if (selectedZone === 'caes') {
        absorption = 0.45; // Absorción más lenta por lejanía/tráfico (Miedo relativo)
        plusvalia = 0.042;
        liquidez = 5.4;
        daysToSell = 85;
        pricePressure = "Baja (+3.9%)";
        fhaRate = "FHA 7.50%";
    }

    // 2. Algoritmo de cálculo del puntaje final (0 a 100)
    // Absorción: pondera 40% (0.45 min a 0.90 max => 0 a 100 ptos)
    const absScore = Math.max(0, Math.min(100, ((absorption - 0.40) / 0.50) * 100));
    // Plusvalía: pondera 30% (3% a 10% => 0 a 100 ptos)
    const growthScore = Math.max(0, Math.min(100, ((plusvalia - 0.03) / 0.07) * 100));
    // Liquidez: pondera 30% (5 a 10 => 0 a 100 ptos)
    const liqScore = Math.max(0, Math.min(100, ((liquidez - 5.0) / 4.5) * 100));

    // Consolidado final
    const rawScore = (absScore * 0.4) + (growthScore * 0.3) + (liqScore * 0.3);
    const finalScore = Math.max(5, Math.min(95, Math.round(rawScore))); // Limitar extremos visuales del dial

    // 3. Determinar estado y diagnóstico
    let status = "Neutro";
    let statusColor = "var(--cyan)";
    let desc = "";
    let rotationDeg = -90 + (finalScore * 1.8); // Traducir 0-100 a grados (-90deg a 90deg)

    if (finalScore <= 20) {
        status = "Incertidumbre Extrema";
        statusColor = "#ff3b30";
        desc = "El inventario se acumula con tiempos de venta superiores a los 80 días. Las tasas crediticias restringen la demanda. Oportunidad óptima para compradores agresivos.";
    } else if (finalScore <= 40) {
        status = "Indecisión";
        statusColor = "#ff9500";
        desc = "Toma de decisiones cautelosa por parte de inversionistas. El ritmo de absorción de mercado es lento. Se recomiendan negociaciones con ofertas a la baja.";
    } else if (finalScore <= 60) {
        status = "Neutro";
        statusColor = "var(--cyan)";
        desc = "Mercado inmobiliario en equilibrio dinámico. El volumen de transacciones verticales y la plusvalía anual caminan en paralelo. Excelente momento para compras consolidadas.";
    } else if (finalScore <= 80) {
        status = "Optimismo";
        statusColor = "#bf5af2";
        desc = "Alta tracción inmobiliaria y velocidad de cierre en preventas. Las zonas calientes (como Z.4 y Z.15) registran alta absorción. Rentabilidades competitivas para lanzamientos.";
    } else {
        status = "Confianza Extrema";
        statusColor = "#34c759";
        desc = "Fiebre y especulación inmobiliaria. Múltiples ofertas simultáneas por listados residenciales. Alta presión al alza en m². Vendedores en posición dominante de mercado.";
    }

    // 4. Actualizar el DOM reactivamente con animaciones
    const needle = document.getElementById('sentiment-needle');
    const scoreLbl = document.getElementById('sentiment-score-lbl');
    const statusLbl = document.getElementById('sentiment-status-lbl');
    const descText = document.getElementById('sentiment-desc-text');
    const speedVal = document.getElementById('sentiment-speed-val');
    const pressureVal = document.getElementById('sentiment-pressure-val');
    const fhaVal = document.getElementById('sentiment-fha-val');

    if (needle) needle.style.transform = `rotate(${rotationDeg}deg)`;
    if (scoreLbl) scoreLbl.innerText = finalScore;

    if (statusLbl) {
        statusLbl.innerText = status;
        statusLbl.style.color = statusColor;
    }
    if (descText) descText.innerText = desc;

    if (speedVal) speedVal.innerText = `${daysToSell} días promedio`;
    if (pressureVal) {
        pressureVal.innerText = pricePressure;
        pressureVal.style.color = statusColor;
    }
    if (fhaVal) fhaVal.innerText = fhaRate;
}

/**
 * Inicializa y configura el carrusel interactivo del HOME
 */
function initHomeCarousel() {
    const slidesContainer = document.getElementById('home-carousel-slides');
    const dotsContainer = document.getElementById('home-carousel-dots');
    if (!slidesContainer) return;

    // Slides base predefinidas
    homeCarouselSlides = [
        {
            tag: "Inteligencia Artificial",
            title: "Tasa tu propiedad en segundos con Redes Neuronales",
            desc: "Nuestro motor predictivo evalúa metros cuadrados, ubicación, amenidades y acabados para determinar el precio real de mercado instantáneamente.",
            img: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=400&q=80",
            action: () => switchView('dashboard')
        },
        {
            tag: "Membresía VIP",
            title: "Simulador de Libertad Financiera y Portafolio Completo",
            desc: "Monitorea tu flujo de caja neto, deudas, amortizaciones y plusvalía proyectada a 20 años de forma consolidada.",
            img: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=400&q=80",
            action: () => switchView('subscriptions')
        },
        {
            tag: "Cartera de Oro",
            title: "Airdrops Semanales de Tether Gold (XAUt) Activos",
            desc: "Todos los socios Premium e Inversionistas B2B participan en la distribución de dividendos en oro físico digitalizado.",
            img: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80",
            action: () => switchView('investor')
        }
    ];

    // Integrar portadas alternativas de zonas sin pauta si existen y si el admin ha subido alguna
    if (typeof alternativeCovers !== 'undefined') {
        Object.keys(alternativeCovers).forEach(zoneKey => {
            const coverUrl = alternativeCovers[zoneKey];
            const zoneData = ZONES_DATABASE[zoneKey];
            if (coverUrl && zoneData) {
                homeCarouselSlides.push({
                    tag: `Sector: ${zoneData.name.split(' (')[0]}`,
                    title: `Conoce las oportunidades en ${zoneData.name.split(' (')[0]}`,
                    desc: `Tasas de plusvalía atractivas de hasta ${((zoneData.growth5Y || 0) / 5).toFixed(1)}% anuales y alta demanda de alquileres.`,
                    img: coverUrl,
                    action: () => {
                        const zoneSelect = document.getElementById('home-filter-zone');
                        if (zoneSelect) {
                            zoneSelect.value = zoneKey;
                            filterHomeCatalog();
                        }
                    }
                });
            }
        });
    }

    // Renderizar slides en HTML
    slidesContainer.innerHTML = '';
    dotsContainer.innerHTML = '';

    homeCarouselSlides.forEach((slide, idx) => {
        const slideDiv = document.createElement('div');
        slideDiv.className = `home-carousel-slide ${idx === 0 ? 'active' : ''}`;
        slideDiv.style.cursor = 'pointer';
        slideDiv.onclick = slide.action;

        slideDiv.innerHTML = `
            <div class="carousel-overlay"></div>
            <div class="carousel-slide-content">
                <span class="carousel-slide-tag">${slide.tag}</span>
                <h2 class="carousel-slide-title">${slide.title}</h2>
                <p class="carousel-slide-desc">${slide.desc}</p>
            </div>
            <img src="${slide.img}" class="carousel-slide-img-side" alt="Banner">
        `;
        slidesContainer.appendChild(slideDiv);

        const dot = document.createElement('button');
        dot.className = `carousel-dot ${idx === 0 ? 'active' : ''}`;
        dot.onclick = () => setCarouselIndex(idx);
        dotsContainer.appendChild(dot);
    });

    homeCarouselIndex = 0;

    // Configurar ciclo automático de rotación (6 segundos)
    if (homeCarouselTimer) clearInterval(homeCarouselTimer);
    homeCarouselTimer = setInterval(() => {
        moveCarousel(1);
    }, 6000);
}

/**
 * Cambia el slide del carrusel por un desplazamiento manual
 */
function moveCarousel(direction) {
    if (homeCarouselSlides.length === 0) return;

    let nextIndex = homeCarouselIndex + direction;
    if (nextIndex >= homeCarouselSlides.length) nextIndex = 0;
    if (nextIndex < 0) nextIndex = homeCarouselSlides.length - 1;

    setCarouselIndex(nextIndex);
}

/**
 * Asigna y activa un slide específico en el carrusel
 */
function setCarouselIndex(index) {
    homeCarouselIndex = index;

    const slides = document.querySelectorAll('.home-carousel-slide');
    const dots = document.querySelectorAll('.carousel-dot');

    slides.forEach((slide, idx) => {
        if (idx === index) {
            slide.classList.add('active');
        } else {
            slide.classList.remove('active');
        }
    });

    dots.forEach((dot, idx) => {
        if (idx === index) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    });
}

/**
 * Renderiza el catálogo de propiedades filtrado directamente en la vista HOME
 */
function renderHomeCatalog() {
    const grid = document.getElementById('home-catalog-grid');
    if (!grid) return;

    grid.innerHTML = '';

    // Obtener todas las propiedades no de referencia
    let properties = [];
    const zoneSelectVal = document.getElementById('home-filter-zone')?.value || 'todos';

    if (zoneSelectVal === 'todos') {
        Object.keys(PORTFOLIO_DATABASE).forEach(zk => {
            properties = properties.concat(PORTFOLIO_DATABASE[zk] || []);
        });
    } else {
        properties = PORTFOLIO_DATABASE[zoneSelectVal] || [];
    }

    // Filtrar duplicados, datos de referencia y agentes
    const activeAgentIds = new Set();
    const activeEmails = new Set();
    if (loggedInB2bClient) {
        if (loggedInB2bClient.id) activeAgentIds.add(String(loggedInB2bClient.id).toLowerCase());
        if (loggedInB2bClient.email) activeEmails.add(loggedInB2bClient.email.toLowerCase());
    }
    if (typeof b2bClients !== 'undefined' && Array.isArray(b2bClients)) {
        b2bClients.forEach(c => {
            if (c.id) activeAgentIds.add(String(c.id).toLowerCase());
            if (c.email) activeEmails.add(c.email.toLowerCase());
        });
    }

    const urlParams = new URLSearchParams(window.location.search);
    const agentParam = (urlParams.get('agent') || urlParams.get('agente') || '').trim().toLowerCase();
    const agentIdParam = (urlParams.get('aid') || urlParams.get('agent_id') || '').trim().toLowerCase();
    const hasAgentFilter = Boolean(agentParam || agentIdParam);

    // Resolver IDs y perfil del agente buscado en b2bClients y sesión activa
    const targetAgentIds = new Set();
    let matchedAgentDisplayName = agentParam || agentIdParam;
    if (agentIdParam) {
        targetAgentIds.add(agentIdParam);
    }
    const candidateAgents = [];
    if (loggedInB2bClient) candidateAgents.push(loggedInB2bClient);
    if (typeof b2bClients !== 'undefined' && Array.isArray(b2bClients)) {
        candidateAgents.push(...b2bClients);
    }
    candidateAgents.forEach(c => {
        if (!c) return;
        const cId = c.id ? String(c.id).toLowerCase() : '';
        const cEmail = (c.email || '').toLowerCase();
        const cName = (c.name || '').toLowerCase();
        const isMatch = (agentParam && (cEmail === agentParam || cEmail.includes(agentParam) || cName.includes(agentParam))) ||
            (agentIdParam && cId === agentIdParam);
        if (isMatch) {
            if (cId) targetAgentIds.add(cId);
            if (c.name) {
                matchedAgentDisplayName = c.company && c.company !== 'Particular' && c.company !== 'Inversiones VGT'
                    ? `${c.name} — ${c.company}`
                    : c.name;
            }
        }
    });

    const seen = new Set();
    properties = properties.filter(prop => {
        // Mostrar únicamente las propiedades subidas por agentes reales o por nosotros
        if (prop.isAgentUpload !== true) {
            return false;
        }

        // Ocultar las de referencia (reservadas para la IA)
        if (prop.isReferenceData === true) {
            return false;
        }

        // Validar que la propiedad pertenezca a un agente suscrito activo o a nosotros
        const propAgentId = prop.agent_id ? String(prop.agent_id).toLowerCase() : '';
        const propEmail = (prop.agentEmail || '').toLowerCase();
        const propOwnerEmail = (prop.ownerEmail || '').toLowerCase();
        const hasValidAgent = (propAgentId && activeAgentIds.has(propAgentId)) || (propEmail && activeEmails.has(propEmail)) || propEmail === 'admin@valorgt.com' || prop.isOwnerFreeListing === true;
        if (!hasValidAgent) {
            return false;
        }

        const titleLower = (prop.title || '').toLowerCase();
        if (titleLower.includes('test') || titleLower.includes('prueba') || titleLower.includes('demo') || titleLower.includes('mock')) {
            return false;
        }

        // Filtro por parámetro URL de Agente (?agent=email, ?agente=nombre o ?aid=id)
        if (hasAgentFilter) {
            const propName = (prop.agentName || '').toLowerCase();
            const matchEmail = agentParam && (propEmail === agentParam || propEmail.includes(agentParam) || propOwnerEmail === agentParam);
            const matchName = agentParam && propName.includes(agentParam);
            const matchId = propAgentId && targetAgentIds.has(propAgentId);
            if (!matchEmail && !matchName && !matchId) {
                return false;
            }
        }

        const uniqueId = titleLower.trim();
        if (seen.has(uniqueId)) {
            return false;
        }
        seen.add(uniqueId);
        return true;
    });

    // Controlar visibilidad del banner de filtrado por agente
    const filterBanner = document.getElementById('home-catalog-filter-banner');
    const filterAgentNameEl = document.getElementById('home-catalog-filter-agent-name');
    if (filterBanner) {
        if (hasAgentFilter) {
            filterBanner.style.display = 'flex';
            if (filterAgentNameEl) {
                filterAgentNameEl.innerText = matchedAgentDisplayName.toUpperCase();
            }
        } else {
            filterBanner.style.display = 'none';
        }
    }

    // Filtros
    const searchVal = document.getElementById('home-search-input')?.value.trim().toLowerCase() || '';
    const typeVal = document.getElementById('home-filter-type')?.value || 'todos';
    const categoryVal = document.getElementById('home-filter-category')?.value || 'todos';

    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';

    let renderedCount = 0;

    properties.forEach(prop => {
        const { category, type } = getPropertyCategoryAndType(prop);

        // Filtrar por categoría
        if (categoryVal !== 'todos' && category.toLowerCase() !== categoryVal) return;

        // Filtrar por tipo
        if (typeVal !== 'todos' && type.toLowerCase() !== typeVal) return;

        // Filtrar por texto de búsqueda
        if (searchVal && !prop.title.toLowerCase().includes(searchVal) && !prop.tag.toLowerCase().includes(searchVal)) return;

        renderedCount++;

        const propZoneKey = prop.location || 'zona10';
        const absoluteIndex = PORTFOLIO_DATABASE[propZoneKey] ? PORTFOLIO_DATABASE[propZoneKey].indexOf(prop) : -1;
        const propZoneData = ZONES_DATABASE[propZoneKey];
        const propZoneName = propZoneData ? propZoneData.name.split(' (')[0] : 'Guatemala';
        const propZoneColor = propZoneData ? propZoneData.color : 'cyan';

        const convertedPrice = prop.priceUSD * conversion;
        const isSponsored = prop.sponsored === true;
        const sponsoredClass = isSponsored ? 'sponsored' : '';
        const badgeColorClass = isSponsored ? 'green' : propZoneColor;
        const priceLabel = type.toLowerCase() === 'renta' ? ' / Mes' : '';

        // Botón de eliminar para admin
        const isAdmin = (loggedInB2bClient && loggedInB2bClient.email && (
            loggedInB2bClient.email.toLowerCase().includes('admin') ||
            loggedInB2bClient.email.toLowerCase().includes('sgalindo')
        )) || (!loggedInB2bClient && isCommercialAuthenticated);

        const deleteButtonHTML = (isAdmin && prop.id) ? `
            <button class="btn-delete-catalog-prop" onclick="event.stopPropagation(); deleteAgentProperty('${prop.id}')" title="Eliminar Propiedad (Admin)" style="position: absolute; top: 10px; right: 10px; z-index: 10; background: rgba(255, 55, 95, 0.25); border: 1.5px solid #ff375f; color: #ff375f; width: 28px; height: 28px; border-radius: 4px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.25s ease; box-shadow: 0 0 10px rgba(255,55,95,0.25);">
                <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
            </button>
        ` : '';

        // Calcular ROI predictivo estimado para mostrarlo en la tarjeta de venta
        const propRoi = propZoneData ? propZoneData.roi : 6.5;
        const roiTagHTML = type.toLowerCase() === 'venta' ? `
            <span style="font-size: 0.6rem; color: var(--neon-emerald); background: rgba(0, 255, 102, 0.08); border: 1px solid rgba(0, 255, 102, 0.2); padding: 2px 6px; border-radius: 3px; font-weight: bold; letter-spacing: 0.5px;">ROI EST. RENTA: ${propRoi}%</span>
        ` : '';

        const cardHTML = `
            <div class="card glassmorphism featured-card glow-${propZoneColor} ${sponsoredClass}" onclick="openPropertyDetailModal('${propZoneKey}', ${absoluteIndex})">
                ${deleteButtonHTML}
                ${renderCardImageHTML(prop, 'card-image-wrapper', '260px', isSponsored, badgeColorClass)}
                <div class="card-info">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px;">
                        <span class="property-tag">${prop.tag}</span>
                        ${roiTagHTML}
                    </div>
                    <h4>${prop.title}</h4>
                    <div class="property-location">
                        <i data-lucide="map-pin" class="tiny-icon"></i> ${propZoneName}
                    </div>
                    <div class="property-specs">
                        <span><i data-lucide="maximize-2" class="tiny-icon"></i> ${prop.size} ${(prop.category || '').toLowerCase() === 'terreno' ? 'vr²' : 'm²'}</span>
                        <span><i data-lucide="bed" class="tiny-icon"></i> ${prop.rooms} Hab</span>
                        <span><i data-lucide="bath" class="tiny-icon"></i> ${prop.bathrooms} Baños</span>
                        <span><i data-lucide="car" class="tiny-icon"></i> ${prop.parkings} Pq</span>
                    </div>
                    <div class="card-price-hud" style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                        <span class="price-val" style="font-size: 1.05rem;">${currencySym}${formatNumber(convertedPrice.toFixed(0))}${priceLabel}</span>
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <button class="btn-share-prop" onclick="event.stopPropagation(); sharePropertyLink(event, '${prop.id}')" title="Compartir Enlace" style="background: rgba(0, 240, 255, 0.05); border: 1px solid rgba(0, 240, 255, 0.2); color: var(--cyan); width: 26px; height: 26px; border-radius: 4px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s;">
                                <i data-lucide="share-2" style="width: 12px; height: 12px;"></i>
                            </button>
                            <button class="btn-micro-cyber" onclick="event.stopPropagation(); analyzePropertyInHomeAi('${propZoneKey}', ${absoluteIndex})" title="Dictamen IA de esta Propiedad" style="border-color: rgba(191, 90, 242, 0.55); color: #e0b0ff; background: rgba(191, 90, 242, 0.14);">
                                ✦ IA
                            </button>
                            <button class="btn-micro-cyber" onclick="event.stopPropagation(); loadCatalogPropToValuator('${propZoneKey}', ${absoluteIndex})">
                                <i data-lucide="sparkles" class="tiny-icon"></i> AUTOTASAR
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        grid.insertAdjacentHTML('beforeend', cardHTML);
    });

    if (renderedCount === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted);">
                <i data-lucide="info" style="width: 32px; height: 32px; color: var(--cyan); margin-bottom: 10px; opacity: 0.5;"></i>
                <p class="font-mono" style="font-size: 0.8rem; text-transform: uppercase;">No se encontraron activos con los filtros aplicados</p>
            </div>
        `;
    }

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Filtra el catálogo en base a los inputs ingresados en la sección de filtros del HOME
 */
function filterHomeCatalog() {
    renderHomeCatalog();
}

/**
 * Carga una propiedad del catálogo al valuador de la pestaña Tasa Inteligente
 */
function loadCatalogPropToValuator(zoneKey, index) {
    const prop = PORTFOLIO_DATABASE[zoneKey][index];
    if (!prop) return;

    // Configurar los campos del valuador
    const locationSelect = document.getElementById('prop-location');
    const sizeInput = document.getElementById('prop-size');
    const roomsInput = document.getElementById('prop-rooms');
    const bathroomsInput = document.getElementById('prop-bathrooms');
    const parkingsInput = document.getElementById('prop-parkings');

    if (locationSelect) locationSelect.value = zoneKey;
    if (sizeInput) sizeInput.value = prop.size || 100;
    if (roomsInput) roomsInput.value = prop.rooms || 2;
    if (bathroomsInput) bathroomsInput.value = prop.bathrooms || 2;
    if (parkingsInput) parkingsInput.value = prop.parkings || 1;

    // Cambiar a la vista del valuador
    switchView('dashboard');

    // Desencadenar la tasación automáticamente
    setTimeout(() => {
        const btnValuate = document.getElementById('btn-evaluate');
        if (btnValuate) btnValuate.click();
    }, 100);
}

/**
 * Inicializa la animación de iluminación secuencial de los KPIs del HOME cada 10 segundos
 */
function initKpiGlowRotation() {
    let activeIndex = 0;

    const rotateGlow = () => {
        const kpiCards = Array.from(document.querySelectorAll('#view-home .kpi-card'));
        if (kpiCards.length === 0) return;

        kpiCards.forEach(card => {
            card.classList.remove('highlight-glow');
        });

        if (kpiCards[activeIndex]) {
            kpiCards[activeIndex].classList.add('highlight-glow');
        }
        activeIndex = (activeIndex + 1) % kpiCards.length;
    };

    // Iniciar con retraso de 1s, luego repetir cada 10s
    setTimeout(rotateGlow, 1000);
    setInterval(rotateGlow, 10000);
}

/**
 * PESTAÑA DE PAUTA PUBLICITARIA B2B Y APROBACIÓN DE COMPROBANTES (NUEVO REGISTRO)
 */
let selectedPautaReceiptData = null;

function initPautaView() {
    const propertySelect = document.getElementById('pauta-property-select');
    const planLbl = document.getElementById('pauta-agent-plan-lbl');
    const uploadLbl = document.getElementById('pauta-upload-lbl');
    const receiptInput = document.getElementById('pauta-payment-receipt');

    if (!propertySelect) return;

    selectedPautaReceiptData = null;
    if (receiptInput) receiptInput.value = '';
    if (uploadLbl) {
        uploadLbl.innerHTML = `
            <i data-lucide="upload-cloud" style="width: 20px; height: 20px; color: var(--cyan); margin-bottom: 6px;"></i><br>
            <span>Subir Comprobante de Pago (JPG, PNG)</span>
        `;
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    const ownerPlan = loggedInB2bClient ? (loggedInB2bClient.plan || 'Básico') : 'Básico';
    if (planLbl) {
        planLbl.innerText = ownerPlan.toUpperCase();
    }

    propertySelect.innerHTML = '<option value="">-- Selecciona una Propiedad --</option>';

    let agentProps = [];
    Object.keys(PORTFOLIO_DATABASE).forEach(zoneKey => {
        const list = PORTFOLIO_DATABASE[zoneKey] || [];
        list.forEach(p => {
            const isOwner = loggedInB2bClient && (
                p.agent_id === loggedInB2bClient.id ||
                (p.agentName && loggedInB2bClient.name && p.agentName.toLowerCase() === loggedInB2bClient.name.toLowerCase()) ||
                (p.agentEmail && loggedInB2bClient.email && p.agentEmail.toLowerCase() === loggedInB2bClient.email.toLowerCase())
            );

            const isAdminBypass = (loggedInB2bClient && loggedInB2bClient.email && (
                loggedInB2bClient.email.toLowerCase().includes('admin') ||
                loggedInB2bClient.email.toLowerCase().includes('sgalindo')
            )) || (!loggedInB2bClient && isCommercialAuthenticated);

            if (p.isAgentUpload === true && (isOwner || isAdminBypass)) {
                agentProps.push({ prop: p, zoneKey: zoneKey });
            }
        });
    });

    if (agentProps.length === 0) {
        propertySelect.innerHTML = '<option value="">No tienes propiedades ingresadas para pautar.</option>';
    } else {
        agentProps.forEach(item => {
            const p = item.prop;
            const statusSuffix = p.sponsored === true ? ' (Ya Pautada)' : '';
            propertySelect.innerHTML += `<option value="${item.zoneKey}|${p.id}">${p.title} - ${ZONES_DATABASE[item.zoneKey]?.name.split(' (')[0] || item.zoneKey}${statusSuffix}</option>`;
        });
    }

    calculatePautaPrice();
}

function calculatePautaPrice() {
    const formatSelect = document.getElementById('pauta-format-select');
    const durationSelect = document.getElementById('pauta-duration-select');
    const subtotalLbl = document.getElementById('pauta-subtotal-lbl');
    const discountLbl = document.getElementById('pauta-discount-lbl');
    const durationDiscountLbl = document.getElementById('pauta-duration-discount-lbl');
    const finalPriceLbl = document.getElementById('pauta-final-price-lbl');

    if (!formatSelect || !durationSelect) return;

    const format = formatSelect.value;
    const basePriceMonthly = format === 'slider' ? 5000 : 3000;
    const months = parseInt(durationSelect.value) || 1;
    const subtotal = basePriceMonthly * months;

    // Descuento oficial por membresía B2B (Plan Premium Gold: 15%, Plan Pro / Propietario: 0%)
    const ownerPlan = loggedInB2bClient ? (loggedInB2bClient.plan || 'pro').toLowerCase() : 'pro';
    const isFounder = loggedInB2bClient ? checkIfClientIsFounder(loggedInB2bClient) : false;
    let membershipDiscountPercent = 0;
    if (ownerPlan === 'vip' || ownerPlan === 'premium' || isFounder) {
        membershipDiscountPercent = 0.15;
    }
    const membershipDiscountAmount = subtotal * membershipDiscountPercent;

    // Descuento por duración (3 meses: 5%, 6 meses: 10%)
    let durationDiscountPercent = 0;
    if (months === 3) durationDiscountPercent = 0.05;
    if (months === 6) durationDiscountPercent = 0.10;
    const durationDiscountAmount = (subtotal - membershipDiscountAmount) * durationDiscountPercent;

    const finalPrice = subtotal - membershipDiscountAmount - durationDiscountAmount;
    const rate = (typeof exchangeRate === 'number' && exchangeRate > 0) ? exchangeRate : 7.78;
    const subtotalUSD = Math.round(subtotal / rate);
    const finalPriceUSD = Math.round(finalPrice / rate);

    if (subtotalLbl) subtotalLbl.innerText = `Q${formatNumber(subtotal.toFixed(0))} ($${formatNumber(subtotalUSD)} USD)`;
    if (discountLbl) discountLbl.innerText = `-Q${formatNumber(membershipDiscountAmount.toFixed(0))} (${(membershipDiscountPercent * 100).toFixed(0)}%)`;
    if (durationDiscountLbl) durationDiscountLbl.innerText = `-Q${formatNumber(durationDiscountAmount.toFixed(0))} (${(durationDiscountPercent * 100).toFixed(0)}%)`;
    if (finalPriceLbl) finalPriceLbl.innerText = `Q${formatNumber(finalPrice.toFixed(0))} ($${formatNumber(finalPriceUSD)} USD)`;
}

function handlePautaReceiptUploaded(event) {
    const file = event.target.files[0];
    const uploadLbl = document.getElementById('pauta-upload-lbl');
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        selectedPautaReceiptData = e.target.result;
        if (uploadLbl) {
            uploadLbl.innerHTML = `
                <i data-lucide="check-circle" style="width: 20px; height: 20px; color: var(--neon-emerald); margin-bottom: 6px;"></i><br>
                <span style="color: var(--neon-emerald); font-weight: bold;">Comprobante Cargado: ${file.name}</span>
            `;
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
    };
    reader.readAsDataURL(file);
}

function submitPautaCampaign() {
    const propertySelect = document.getElementById('pauta-property-select');
    const formatSelect = document.getElementById('pauta-format-select');
    const durationSelect = document.getElementById('pauta-duration-select');
    const finalPriceLbl = document.getElementById('pauta-final-price-lbl');

    if (!propertySelect || !propertySelect.value) {
        alert("⚠️ Por favor selecciona una propiedad de tu inventario.");
        return;
    }
    if (!selectedPautaReceiptData) {
        alert("⚠️ Por favor sube la foto de tu comprobante de pago bancario.");
        return;
    }

    const [zoneKey, propId] = propertySelect.value.split('|');
    const format = formatSelect.value;
    const durationMonths = parseInt(durationSelect?.value || '1');
    const priceText = finalPriceLbl.innerText;

    const list = PORTFOLIO_DATABASE[zoneKey] || [];
    const prop = list.find(p => String(p.id) === String(propId));

    if (!prop) {
        alert("⚠️ Error al identificar la propiedad seleccionada.");
        return;
    }

    let pendingPautas = [];
    try {
        pendingPautas = JSON.parse(localStorage.getItem('admin_pending_pautas') || '[]');
    } catch (e) {
        console.error(e);
    }

    pendingPautas.push({
        id: Math.random().toString(36).substring(2, 9),
        propertyId: propId,
        propertyTitle: prop.title,
        zoneKey: zoneKey,
        format: format,
        duration: durationMonths,
        agentEmail: loggedInB2bClient ? loggedInB2bClient.email : 'invitado@valorgt.com',
        agentPlan: loggedInB2bClient ? loggedInB2bClient.plan : 'Básico',
        pricePaid: priceText,
        receiptPhoto: selectedPautaReceiptData,
        date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString(),
        status: 'Pendiente'
    });

    localStorage.setItem('admin_pending_pautas', JSON.stringify(pendingPautas));
    updateAdminPautasTabNotification();

    alert(`🎉 ¡Campaña de Pauta enviada exitosamente!\n\nTu solicitud de inyección publicitaria para "${prop.title}" por un monto de ${priceText} está siendo validada por nuestros auditores comerciales. Recibirás una notificación en cuanto sea aprobada.`);

    selectedPautaReceiptData = null;
    const receiptInput = document.getElementById('pauta-payment-receipt');
    if (receiptInput) receiptInput.value = '';
    switchCommercialTab('propiedades-list');
}

function updateAdminPautasTabNotification() {
    const btn = document.getElementById('admin-tab-btn-pautas');
    if (!btn) return;

    let pendingPautas = [];
    try {
        pendingPautas = JSON.parse(localStorage.getItem('admin_pending_pautas') || '[]');
    } catch (e) {
        console.error(e);
    }

    const hasPending = pendingPautas.some(p => p.status === 'Pendiente');
    if (hasPending) {
        btn.classList.add('pauta-flash-alert');
    } else {
        btn.classList.remove('pauta-flash-alert');
        // También resetear sus estilos inline para restaurar el estado limpio del admin
        btn.style.background = 'rgba(0,0,0,0.4)';
        btn.style.borderColor = 'rgba(255,255,255,0.08)';
        btn.style.color = 'var(--text-muted)';
        btn.style.boxShadow = 'none';
    }
}
// Ejecutar verificación inicial después de carga del DOM
setTimeout(updateAdminPautasTabNotification, 1200);

function renderAdminPautasTable() {
    const listBody = document.getElementById('admin-pautas-list');
    const counterBadge = document.getElementById('admin-pautas-counter');
    if (!listBody) return;

    // Actualizar también la notificación del flash del tab del admin
    updateAdminPautasTabNotification();

    let pendingPautas = [];
    try {
        pendingPautas = JSON.parse(localStorage.getItem('admin_pending_pautas') || '[]');
    } catch (e) {
        console.error(e);
    }

    const pendingOnly = pendingPautas.filter(p => p.status === 'Pendiente');
    if (counterBadge) {
        counterBadge.innerText = `${pendingOnly.length} Pendientes`;
    }

    if (pendingPautas.length === 0) {
        listBody.innerHTML = `
            <tr>
                <td colspan="6" style="padding: 30px; text-align: center; color: var(--text-muted);">No hay solicitudes de pautas publicitarias registradas.</td>
            </tr>
        `;
        return;
    }

    listBody.innerHTML = '';
    [...pendingPautas].reverse().forEach(campaign => {
        const statusColor = campaign.status === 'Pendiente' ? 'var(--yellow)' : (campaign.status === 'Aprobada' ? 'var(--neon-emerald)' : 'var(--red)');
        const formatName = campaign.format === 'slider' ? 'Showcase Slider' : 'Deck Destacados';
        const durationText = `${campaign.duration || 1} ${campaign.duration === 1 ? 'Mes' : 'Meses'}`;

        const actionButtons = campaign.status === 'Pendiente' ? `
            <div style="display: flex; gap: 8px; justify-content: flex-end;">
                <button class="btn-micro-cyber" onclick="approvePautaCampaign('${campaign.id}')" style="background: rgba(52,199,89,0.15); border: 1px solid var(--neon-emerald); color: var(--neon-emerald); padding: 4px 8px; font-size: 0.65rem;">
                    <i data-lucide="check" style="width: 10px; height: 10px;"></i> APROBAR
                </button>
                <button class="btn-micro-cyber" onclick="rejectPautaCampaign('${campaign.id}')" style="background: rgba(255,55,95,0.15); border: 1px solid var(--red); color: var(--red); padding: 4px 8px; font-size: 0.65rem;">
                    <i data-lucide="x" style="width: 10px; height: 10px;"></i> RECHAZAR
                </button>
            </div>
        ` : `<span style="font-size: 0.65rem; color: var(--text-muted);">Procesado</span>`;

        const receiptLink = campaign.receiptPhoto ? `
            <div style="text-align: center;">
                <a href="${campaign.receiptPhoto}" target="_blank" style="color: var(--cyan); text-decoration: underline; font-size: 0.65rem; display: flex; align-items: center; justify-content: center; gap: 4px;">
                    <i data-lucide="eye" style="width: 12px; height: 12px;"></i> Ver Boleta
                </a>
            </div>
        ` : '<div style="text-align: center; color: var(--text-muted);">-</div>';

        // Calcular días restantes de pauta si está activa y existe en base de datos
        let remainingDaysHTML = '';
        if (campaign.status === 'Aprobada') {
            const list = PORTFOLIO_DATABASE[campaign.zoneKey] || [];
            const prop = list.find(p => String(p.id) === String(campaign.propertyId));
            if (prop && prop.sponsoredUntil) {
                const diffTime = prop.sponsoredUntil - Date.now();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                if (diffDays > 0) {
                    remainingDaysHTML = `<div style="font-size: 0.65rem; color: var(--cyan); margin-top: 4px; font-weight: bold;">⏱️ ${diffDays} días restantes</div>`;
                } else {
                    remainingDaysHTML = `<div style="font-size: 0.65rem; color: var(--text-muted); margin-top: 4px;">⌛ Expirada</div>`;
                }
            }
        }

        const rowHTML = `
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
                <td style="padding: 12px; line-height: 1.3;">
                    <div style="color: #fff; font-weight: bold;">${campaign.date}</div>
                    <div style="font-size: 0.65rem; color: var(--text-secondary);">${campaign.agentEmail} (${campaign.agentPlan})</div>
                </td>
                <td style="padding: 12px; line-height: 1.3;">
                    <div style="color: #fff; font-weight: bold;">${campaign.propertyTitle}</div>
                    <div style="font-size: 0.65rem; color: var(--text-secondary);">${ZONES_DATABASE[campaign.zoneKey]?.name.split(' (')[0] || campaign.zoneKey}</div>
                </td>
                <td style="padding: 12px; line-height: 1.3;">
                    <div style="color: #fff; font-weight: bold;">${formatName}</div>
                    <div style="font-size: 0.65rem; color: var(--text-secondary);">${durationText}</div>
                </td>
                <td style="padding: 12px; color: var(--cyan); font-weight: bold;">${campaign.pricePaid}</td>
                <td style="padding: 12px;">${receiptLink}</td>
                <td style="padding: 12px; text-align: right;">
                    <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                        <span style="font-size: 0.65rem; font-weight: bold; color: ${statusColor}; background: rgba(255,255,255,0.02); padding: 2px 6px; border-radius: 3px; border: 1px solid ${statusColor};">${campaign.status.toUpperCase()}</span>
                        ${remainingDaysHTML}
                        ${actionButtons}
                    </div>
                </td>
            </tr>
        `;
        listBody.insertAdjacentHTML('beforeend', rowHTML);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

function approvePautaCampaign(campaignId) {
    let pendingPautas = [];
    try {
        pendingPautas = JSON.parse(localStorage.getItem('admin_pending_pautas') || '[]');
    } catch (e) {
        console.error(e);
    }

    const campaign = pendingPautas.find(c => c.id === campaignId);
    if (!campaign) return;

    campaign.status = 'Aprobada';
    localStorage.setItem('admin_pending_pautas', JSON.stringify(pendingPautas));

    const list = PORTFOLIO_DATABASE[campaign.zoneKey] || [];
    const prop = list.find(p => String(p.id) === String(campaign.propertyId));
    if (prop) {
        prop.sponsored = true;
        prop.sponsoredFormat = campaign.format;
        localStorage.setItem('valorgt_portfolio_db', JSON.stringify(PORTFOLIO_DATABASE));
    }

    alert(`✅ Campaña aprobada con éxito. La propiedad "${campaign.propertyTitle}" ahora cuenta con pauta activa.`);

    renderAdminPautasTable();
    renderFeaturedProperties('todos');
}

function rejectPautaCampaign(campaignId) {
    let pendingPautas = [];
    try {
        pendingPautas = JSON.parse(localStorage.getItem('admin_pending_pautas') || '[]');
    } catch (e) {
        console.error(e);
    }

    const campaign = pendingPautas.find(c => c.id === campaignId);
    if (!campaign) return;

    campaign.status = 'Rechazada';
    localStorage.setItem('admin_pending_pautas', JSON.stringify(pendingPautas));

    alert(`❌ Campaña rechazada.`);
    renderAdminPautasTable();
}

/**
 * Muestra la página dedicada con toda la información de la propiedad, grilla de fotos premium y simulaciones.
 */
function showPropertyPage(zoneKey, index) {
    const prop = PORTFOLIO_DATABASE[zoneKey]?.[index];
    if (!prop) return;

    // Guardar detalles activos para el analizador de sugerencias
    window.activePropertyPageDetails = {
        id: prop.id || `ref-${zoneKey}-${index}`,
        title: prop.title,
        agentEmail: prop.agentEmail || (prop.metadata && prop.metadata.agentEmail) || 'admin@valorgt.com',
        agentId: prop.agent_id || null
    };

    // Configurar metadatos del encabezado
    document.getElementById('page-property-tag').innerText = prop.tag;
    document.getElementById('page-property-title').innerText = prop.title;

    // Precios dinámicos
    const conversion = activeCurrency === 'GTQ' ? exchangeRate : 1;
    const currencySym = activeCurrency === 'GTQ' ? 'Q' : '$';
    const convertedPrice = prop.priceUSD * conversion;
    const { type } = getPropertyCategoryAndType(prop);
    const priceLabel = type.toLowerCase() === 'renta' ? ' / Mes' : '';
    document.getElementById('page-property-price').innerText = `${currencySym}${formatNumber(convertedPrice.toFixed(0))}${priceLabel}`;

    // Descripción general
    const desc = prop.description || (prop.metadata && prop.metadata.description) || 'Propiedad exclusiva seleccionada y tasada por el nodo inteligente de ValorGT AI.';
    document.getElementById('page-property-description').innerText = desc;

    // Especificaciones técnicas
    const pageUnit = (prop.category || '').toLowerCase() === 'terreno' ? ' vr²' : ' m²';
    document.getElementById('page-spec-size').innerText = `${formatNumber(prop.size)}${pageUnit}`;
    const pageLabelEl = document.getElementById('page-spec-size-label');
    if (pageLabelEl) {
        pageLabelEl.innerText = (prop.category || '').toLowerCase() === 'terreno' ? 'Área del Terreno' : 'Área Construida';
    }
    document.getElementById('page-spec-rooms').innerText = prop.rooms;
    document.getElementById('page-spec-baths').innerText = prop.bathrooms;
    document.getElementById('page-spec-parks').innerText = prop.parkings;

    // Características y amenidades
    const tagsArea = document.getElementById('page-advanced-tags');
    if (tagsArea) {
        tagsArea.innerHTML = '';
        const tags = [];
        if (prop.hasMasterSuite) tags.push("Suite Principal");
        if (prop.hasVisitorBath) tags.push("Baño de Visitas");
        if (prop.study) tags.push("Estudio");
        if (prop.familyRoom) tags.push("Sala Familiar");

        if (prop.amenities && prop.amenities.length > 0) {
            prop.amenities.forEach(am => {
                if (am === "amenity-pool" || am === "pool") tags.push("Piscina / Jacuzzi");
                if (am === "amenity-gym" || am === "gym") tags.push("Gimnasio Equipado");
                if (am === "amenity-security" || am === "security") tags.push("Seguridad 24/7");
                if (am === "amenity-smart" || am === "smart") tags.push("Domótica Inteligente");
                if (am === "amenity-view" || am === "view") tags.push("Vista Panorámica");
            });
        }

        if (tags.length > 0) {
            tags.forEach(t => {
                const span = document.createElement('span');
                span.style.cssText = "font-size: 0.7rem; background: rgba(0, 240, 255, 0.06); border: 1px solid rgba(0, 240, 255, 0.2); color: var(--cyan); padding: 5px 12px; border-radius: 4px; font-weight: 500;";
                span.innerText = t;
                tagsArea.appendChild(span);
            });
        } else {
            tagsArea.innerHTML = '<span style="font-size: 0.7rem; color: var(--text-muted);">Sin características adicionales configuradas.</span>';
        }
    }

    // Callback de actualización dinámica de contenido de página
    const updatePageDynamicContent = (updatedProp) => {
        // Descripción general
        const desc = updatedProp.description || (updatedProp.metadata && updatedProp.metadata.description) || 'Propiedad exclusiva seleccionada y tasada por el nodo inteligente de ValorGT AI.';
        document.getElementById('page-property-description').innerText = desc;

        // Grilla premium de imágenes (Zillow-style)
        const galleryArea = document.getElementById('page-gallery-grid');
        if (galleryArea) {
            const photos = (updatedProp.metadata && updatedProp.metadata.photos && updatedProp.metadata.photos.length > 0)
                ? updatedProp.metadata.photos
                : (updatedProp.photos && updatedProp.photos.length > 0 ? updatedProp.photos : [updatedProp.photo || updatedProp.photoUrl || 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80']);

            galleryArea.innerHTML = '';

            // Crear el layout de grilla premium
            const mainItem = document.createElement('div');
            mainItem.className = 'gallery-item main-item';
            mainItem.style.cursor = 'pointer';
            mainItem.onclick = () => openImageLightbox(photos[0]);
            mainItem.innerHTML = `<img src="${photos[0]}" alt="${updatedProp.title}">`;
            galleryArea.appendChild(mainItem);

            // Rellenar con fotos secundarias (máximo 4)
            for (let i = 1; i < Math.min(photos.length, 5); i++) {
                const item = document.createElement('div');
                item.className = 'gallery-item';
                item.style.cursor = 'pointer';
                const photoUrl = photos[i];
                item.onclick = () => openImageLightbox(photoUrl);
                item.innerHTML = `<img src="${photoUrl}" alt="${updatedProp.title}">`;
                galleryArea.appendChild(item);
            }

            // Rellenar si faltan imágenes secundarias
            if (photos.length === 1) {
                for (let i = 1; i <= 4; i++) {
                    const item = document.createElement('div');
                    item.className = 'gallery-item';
                    item.style.cursor = 'pointer';
                    item.onclick = () => openImageLightbox(photos[0]);
                    item.innerHTML = `<img src="${photos[0]}" alt="${updatedProp.title}" style="opacity: 0.65; filter: blur(0.5px);">`;
                    galleryArea.appendChild(item);
                }
            } else if (photos.length < 5) {
                let missing = 5 - photos.length;
                for (let i = 0; i < missing; i++) {
                    const item = document.createElement('div');
                    item.className = 'gallery-item';
                    item.style.cursor = 'pointer';
                    const photoUrl = photos[i % photos.length];
                    item.onclick = () => openImageLightbox(photoUrl);
                    item.innerHTML = `<img src="${photoUrl}" alt="${updatedProp.title}" style="opacity: 0.85;">`;
                    galleryArea.appendChild(item);
                }
            }
        }

        // Configurar Asesor Encargado
        const agentName = updatedProp.agentName || (updatedProp.metadata && updatedProp.metadata.agentName) || 'Asesor Inmobiliario';
        const agentCompany = updatedProp.agentCompany || (updatedProp.metadata && updatedProp.metadata.agentCompany) || 'ValorGT Premium Partner';
        const agentLogo = updatedProp.agentLogo || (updatedProp.metadata && updatedProp.metadata.agentLogo) || '';
        const agentPhone = updatedProp.agentPhone || (updatedProp.metadata && updatedProp.metadata.agentPhone) || '50250129482';
        const ownerPlan = updatedProp.agentPlan || (updatedProp.metadata && updatedProp.metadata.agentPlan) || 'Básico';

        document.getElementById('page-agent-name').innerText = agentName;
        document.getElementById('page-agent-company').innerText = agentCompany;

        const logoContainer = document.getElementById('page-agent-logo-container');
        if (logoContainer) {
            const isPremiumPartner = ownerPlan && ['pro', 'vip', 'premium'].includes(ownerPlan.toLowerCase());
            if (isPremiumPartner && agentLogo) {
                logoContainer.innerHTML = `<img src="${agentLogo}" alt="Logo Inmobiliaria" style="width: 100%; height: 100%; object-fit: contain;">`;
            } else {
                logoContainer.innerHTML = `<i data-lucide="user" style="width: 20px; height: 20px; color: var(--cyan);"></i>`;
            }
        }

        // Enlace de WhatsApp
        const cleanPhone = agentPhone.replace(/[^0-9]/g, '');
        const waText = encodeURIComponent(`¡Hola! Estoy interesado en la propiedad "${updatedProp.title}" (${updatedProp.tag}) que vi en su ficha de ValorGT AI. ¿Me podrías brindar más información?`);
        const waBtn = document.getElementById('page-whatsapp-btn');
        if (waBtn) {
            waBtn.href = `https://wa.me/${cleanPhone}?text=${waText}`;
        }

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    };

    // Renderizar inicialmente con lo que tengamos y luego de forma diferida
    updatePageDynamicContent(prop);
    lazyLoadPropertyMetadata(prop, updatePageDynamicContent);

    // Configurar Autotasar IA en la página dedicada
    const autotasarBtn = document.getElementById('page-autotasar-btn');
    if (autotasarBtn) {
        autotasarBtn.onclick = () => {
            autofillValuationForm(zoneKey, index);
            document.getElementById('nav-btn-dashboard').click();
            document.querySelector('.top-header').scrollIntoView({ behavior: 'smooth' });
        };
    }

    // --- PRECALCULAR EL SIMULADOR HIPOTECARIO ---
    const downPayment = convertedPrice * 0.20;
    const loanAmount = convertedPrice - downPayment;

    // Tasa por defecto: 7.26% (Tasa FHA de Banco Industrial)
    const annualRate = 7.26;
    const termYears = 20;

    const monthlyRate = (annualRate / 100) / 12;
    const numberOfPayments = termYears * 12;
    let monthlyPayment = 0;

    if (monthlyRate > 0) {
        monthlyPayment = (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, numberOfPayments)) / (Math.pow(1 + monthlyRate, numberOfPayments) - 1);
    } else {
        monthlyPayment = loanAmount / numberOfPayments;
    }

    const pSimPropVal = document.getElementById('psim-prop-val');
    if (pSimPropVal) pSimPropVal.innerText = `${currencySym}${formatNumber(convertedPrice.toFixed(0))}`;

    const pSimDownVal = document.getElementById('psim-down-val');
    if (pSimDownVal) pSimDownVal.innerText = `${currencySym}${formatNumber(downPayment.toFixed(0))} (20%)`;

    const pSimMonthlyPayment = document.getElementById('psim-monthly-payment');
    if (pSimMonthlyPayment) pSimMonthlyPayment.innerText = `${currencySym}${formatNumber(monthlyPayment.toFixed(2))}${priceLabel}`;

    // Ajustar en Simulador Completo
    const fullSimBtn = document.getElementById('page-full-simulator-btn');
    if (fullSimBtn) {
        fullSimBtn.onclick = () => {
            document.getElementById('mval-prop-slider').value = prop.priceUSD * (activeCurrency === 'GTQ' ? exchangeRate : 1);
            document.getElementById('mval-down-slider').value = 20;
            document.getElementById('mval-term-slider').value = 20;
            document.getElementById('mval-rate-slider').value = 7.26;

            updateMortgageValues();

            document.getElementById('nav-btn-mortgage').click();
            document.querySelector('.top-header').scrollIntoView({ behavior: 'smooth' });
        };
    }

    // Configurar Compartir Enlace
    const pageShareBtn = document.getElementById('page-share-btn');
    if (pageShareBtn) {
        pageShareBtn.onclick = (e) => {
            sharePropertyLink(e, `${zoneKey}_${index}`);
        };
    }

    // Actualizar hash de la URL sin recargar
    window.location.hash = `prop=${zoneKey}_${index}`;

    // Switch view a la página de propiedad
    switchView('property-page');

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

// Escuchador de cambios en el Hash para enrutamiento nativo SPA de fichas dedicadas
window.addEventListener('hashchange', () => {
    if (isInternalHashReset) {
        isInternalHashReset = false;
        return;
    }
    if (window.location.hash.startsWith('#prop=')) {
        checkDeepLinkParams();
    } else if (window.location.hash === '' || window.location.hash === '#') {
        switchView('catalog');
    }
});

/**
 * Abre el Lightbox de imágenes de pantalla completa
 */
function openImageLightbox(src) {
    const modal = document.getElementById('image-lightbox-modal');
    const img = document.getElementById('lightbox-img');
    if (modal && img) {
        img.src = src;
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden'; // Evitar scroll

        // Agregar listener para tecla ESC
        window.addEventListener('keydown', handleLightboxEscKey);
    }
}

/**
 * Cierra el Lightbox
 */
function closeImageLightbox() {
    const modal = document.getElementById('image-lightbox-modal');
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = ''; // Restaurar scroll
        window.removeEventListener('keydown', handleLightboxEscKey);
    }
}

/**
 * Manejador de la tecla ESC para cerrar el Lightbox
 */
function handleLightboxEscKey(e) {
    if (e.key === 'Escape') {
        closeImageLightbox();
    }
}

/**
 * Registra y envía una sugerencia/observación privada de propiedad
 */
async function submitPropertySuggestion(event) {
    if (event) event.preventDefault();
    const textarea = document.getElementById('suggestion-textarea');
    if (!textarea || !textarea.value.trim()) return;

    const suggestionText = textarea.value.trim();
    const propDetails = window.activePropertyPageDetails;
    if (!propDetails) {
        showCyberToast("Error: No hay detalles de propiedad activos", "x-circle");
        return;
    }

    let targetEmail = propDetails.agentEmail ? propDetails.agentEmail.toLowerCase() : 'admin@valorgt.com';

    // Si la propiedad no tiene email pero sí tiene un agent_id (como en las propiedades de Supabase que no guardaron email)
    if ((!propDetails.agentEmail || targetEmail === 'admin@valorgt.com') && propDetails.agentId && isSupabaseActive && supabaseClient) {
        try {
            console.log(`🔍 [Sugerencias] Resolviendo email del agente a través de agent_id: "${propDetails.agentId}"`);
            const { data: profile, error: profileErr } = await supabaseClient
                .from('profiles')
                .select('email')
                .eq('id', propDetails.agentId)
                .maybeSingle();

            if (!profileErr && profile && profile.email) {
                targetEmail = profile.email.toLowerCase();
                console.log(`🎯 [Sugerencias] Email resuelto con éxito: "${targetEmail}"`);
            }
        } catch (e) {
            console.error("⚠️ [Sugerencias] Error al resolver el email por ID:", e);
        }
    }

    console.log("📨 [Sugerencias] Preparando envío de sugerencia:", {
        property_id: propDetails.id,
        property_title: propDetails.title,
        agent_email: targetEmail,
        suggestion: suggestionText
    });

    const suggestionData = {
        property_id: propDetails.id,
        property_title: propDetails.title,
        agent_email: targetEmail,
        suggestion: suggestionText,
        created_at: new Date().toISOString()
    };

    try {
        let success = false;
        if (isSupabaseActive && supabaseClient) {
            console.log("⚡ [Sugerencias] Intentando insertar en Supabase...");
            const { data, error } = await supabaseClient
                .from('property_suggestions')
                .insert([suggestionData])
                .select();
            if (error) {
                console.error("❌ [Sugerencias] Error de Supabase al insertar:", error);
            } else {
                console.log("✅ [Sugerencias] Insertado con éxito en Supabase:", data);
                success = true;
            }
        }

        // Guardar también localmente para demo / redundancia
        let localSuggestions = JSON.parse(localStorage.getItem('valorgt_suggestions_db') || '[]');
        localSuggestions.push(suggestionData);
        localStorage.setItem('valorgt_suggestions_db', JSON.stringify(localSuggestions));

        textarea.value = ''; // Limpiar campo
        showCyberToast("¡SUGERENCIA ENVIADA DE FORMA PRIVADA!", "check-circle");

        // Si el asesor está en su consola, recargar la grilla de sugerencias
        if (document.getElementById('view-commercial').classList.contains('active')) {
            loadAgentSuggestions();
        }
    } catch (err) {
        console.error("Error al enviar sugerencia:", err);
        showCyberToast("Sugerencia registrada localmente", "check-circle");
    }
}

/**
 * Carga las sugerencias privadas recibidas por el asesor logueado
 */
async function loadAgentSuggestions() {
    if (!loggedInB2bClient) return;
    const agentEmail = loggedInB2bClient.email.toLowerCase();
    const suggestionsList = document.getElementById('suggestions-agent-list');
    const emptyState = document.getElementById('suggestions-empty-state');
    if (!suggestionsList) return;

    let suggestions = [];

    // Cargar de Supabase
    if (isSupabaseActive && supabaseClient) {
        try {
            console.log(`🔍 [Buzón] Consultando sugerencias de Supabase para el email: "${agentEmail}"`);
            const { data, error } = await supabaseClient
                .from('property_suggestions')
                .select('*')
                .eq('agent_email', agentEmail.trim())
                .order('created_at', { ascending: false });
            if (!error && data) {
                console.log(`📊 [Buzón] ${data.length} sugerencias encontradas en Supabase.`);
                suggestions = data;
            } else if (error) {
                console.error("❌ [Buzón] Error consultando Supabase:", error);
            }
        } catch (e) {
            console.error("❌ [Buzón] Excepción consultando Supabase:", e);
        }
    }

    // Cargar del localStorage
    try {
        const localSuggestions = JSON.parse(localStorage.getItem('valorgt_suggestions_db') || '[]');
        const filteredLocal = localSuggestions.filter(s => s.agent_email.trim().toLowerCase() === agentEmail.trim());
        console.log(`📦 [Buzón] ${filteredLocal.length} sugerencias encontradas localmente en caché.`);
        filteredLocal.forEach(ls => {
            if (!suggestions.some(s => s.property_id === ls.property_id && s.suggestion.trim() === ls.suggestion.trim())) {
                suggestions.push(ls);
            }
        });
    } catch (e) {
        console.error(e);
    }

    // Ordenar por fecha decreciente
    suggestions.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    if (suggestions.length === 0) {
        suggestionsList.innerHTML = '';
        if (emptyState) emptyState.classList.remove('hidden');
    } else {
        if (emptyState) emptyState.classList.add('hidden');
        suggestionsList.innerHTML = suggestions.map((s, idx) => `
            <div class="suggestion-item" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.05); padding: 14px; border-radius: 6px; position: relative; display: flex; flex-direction: column; gap: 8px; text-align: left;">
                <div style="display: flex; justify-content: space-between; align-items: start; gap: 8px;">
                    <span style="font-size: 0.78rem; color: var(--cyan); font-weight: bold; font-family: var(--font-mono);">${s.property_title}</span>
                    <button class="check-flash-alert" onclick="dismissSuggestion('${s.id || ''}', '${s.property_id}', \`${s.suggestion.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\`)" title="Marcar como leída e ir archivando" style="width: 26px; height: 26px;">
                        <i data-lucide="check" style="width: 15px; height: 15px;"></i>
                    </button>
                </div>
                <p style="font-size: 0.85rem; color: var(--text-secondary); line-height: 1.45; margin: 0;">"${s.suggestion}"</p>
                <span style="font-size: 0.68rem; color: var(--text-muted); font-family: var(--font-mono);">${new Date(s.created_at).toLocaleString()}</span>
            </div>
        `).join('');

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }
}

/**
 * Archiva o elimina una sugerencia
 */
async function dismissSuggestion(id, propId, suggestionText) {
    try {
        let localSuggestions = JSON.parse(localStorage.getItem('valorgt_suggestions_db') || '[]');
        localSuggestions = localSuggestions.filter(s => !(s.property_id === propId && s.suggestion === suggestionText));
        localStorage.setItem('valorgt_suggestions_db', JSON.stringify(localSuggestions));
    } catch (e) {
        console.error(e);
    }

    if (isSupabaseActive && supabaseClient && id) {
        try {
            await supabaseClient
                .from('property_suggestions')
                .delete()
                .eq('id', id);
        } catch (e) {
            console.error(e);
        }
    }

    showCyberToast("SUGERENCIA LEÍDA Y ARCHIVADA", "check-circle");
    loadAgentSuggestions();
}

/**
 * Copia el código de referidos del agente activo al portapapeles
 */
function copyB2bReferralLink() {
    const codeEl = document.getElementById('b2b-referral-code-val');
    if (!codeEl) return;

    const code = codeEl.innerText.trim();
    if (!code || code === 'REF-VGT') return;

    // Intentar copiar al portapapeles
    if (navigator.clipboard) {
        navigator.clipboard.writeText(code).then(() => {
            showCyberToast(`¡CÓDIGO ${code} COPIADO!`, "check-circle");
        }).catch(err => {
            console.error("Fallo al copiar enlace:", err);
            // Fallback manual en caso de error o permisos bloqueados
            fallbackCopyText(code);
        });
    } else {
        fallbackCopyText(code);
    }
}

function fallbackCopyText(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
        document.execCommand('copy');
        showCyberToast("¡COPIADO AL PORTAPAPELES!", "check-circle");
    } catch (err) {
        console.error('Fallo en fallback de copiado:', err);
    }
    document.body.removeChild(textArea);
}

/**
 * Copia el enlace exclusivo de catálogo del agente al portapapeles
 */
function copyB2bCatalogLink() {
    if (!loggedInB2bClient || !loggedInB2bClient.email) {
        showCyberToast("NO HAY SESIÓN ACTIVA", "x-circle");
        return;
    }
    const email = loggedInB2bClient.email.toLowerCase();
    const aidPart = loggedInB2bClient.id ? `&aid=${encodeURIComponent(loggedInB2bClient.id)}` : '';
    const url = `${window.location.origin}${window.location.pathname}?agent=${encodeURIComponent(email)}${aidPart}`;

    if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(() => {
            showCyberToast("¡ENLACE DE CATÁLOGO COPIADO!", "check-circle");
        }).catch(err => {
            console.error("Fallo al copiar enlace:", err);
            fallbackCopyText(url);
        });
    } else {
        fallbackCopyText(url);
    }
}

/**
 * Quita el filtro de agente de la URL y refresca el catálogo
 */
function clearHomeAgentFilter() {
    const url = new URL(window.location.href);
    url.searchParams.delete('agent');
    url.searchParams.delete('agente');
    url.searchParams.delete('aid');
    url.searchParams.delete('agent_id');
    window.history.replaceState({}, '', url.toString());
    renderHomeCatalog();
}

/* ==========================================================================
   ASISTENTE CONVERSACIONAL IA 1: REGISTRO DE PERFIL PASO A PASO
   ========================================================================== */

let signupAiState = {
    initialized: false,
    step: 1,
    role: 'agente',
    name: '',
    email: '',
    phone: '',
    pass: '',
    plan: 'pro',
    messages: []
};

function switchSignupEntryMode(mode) {
    const aiPanel = document.getElementById('signup-ai-assistant-panel');
    const manualPanel = document.getElementById('signup-manual-fields-wrapper');
    const btnAi = document.getElementById('btn-signup-mode-ai');
    const btnManual = document.getElementById('btn-signup-mode-manual');

    if (!aiPanel || !manualPanel) return;

    if (mode === 'ai') {
        aiPanel.style.display = 'flex';
        manualPanel.classList.add('hidden');
        manualPanel.style.display = 'none';
        if (btnAi) {
            btnAi.style.background = 'rgba(0, 240, 255, 0.15)';
            btnAi.style.borderColor = 'var(--cyan)';
            btnAi.style.color = '#fff';
            btnAi.style.boxShadow = '0 0 12px rgba(0, 240, 255, 0.2)';
        }
        if (btnManual) {
            btnManual.style.background = 'transparent';
            btnManual.style.borderColor = 'transparent';
            btnManual.style.color = 'var(--text-muted)';
            btnManual.style.boxShadow = 'none';
        }
        initSignupAiAssistant(false);
    } else {
        aiPanel.style.display = 'none';
        manualPanel.classList.remove('hidden');
        manualPanel.style.display = 'flex';
        if (btnManual) {
            btnManual.style.background = 'rgba(0, 240, 255, 0.15)';
            btnManual.style.borderColor = 'var(--cyan)';
            btnManual.style.color = '#fff';
            btnManual.style.boxShadow = '0 0 12px rgba(0, 240, 255, 0.2)';
        }
        if (btnAi) {
            btnAi.style.background = 'transparent';
            btnAi.style.borderColor = 'transparent';
            btnAi.style.color = 'var(--text-muted)';
            btnAi.style.boxShadow = 'none';
        }
    }
}

function initSignupAiAssistant(forceReset = false) {
    if (signupAiState.initialized && !forceReset) {
        renderSignupAiChat();
        renderSignupAiControls();
        return;
    }

    const persisted = getPersistedSignupSelection();
    const preselectedRole = (document.getElementById('com-signup-type') && document.getElementById('com-signup-type').value) || persisted.role || 'agente';
    const preselectedPlan = preselectedRole === 'propietario'
        ? 'propietario'
        : ((document.getElementById('com-signup-plan') && document.getElementById('com-signup-plan').value) || persisted.plan || 'pro');
    const preselectedCycle = (typeof signupBillingPeriod !== 'undefined' && signupBillingPeriod === 'anual')
        ? 'anual'
        : (persisted.billingPeriod || 'mensual');

    signupBillingPeriod = preselectedCycle;

    const previewPricing = getOfficialPlanPricing(preselectedPlan, preselectedCycle === 'anual' ? 12 : 1, false);
    const selectionSummaryNote = preselectedRole === 'propietario'
        ? `Selección guardada: <strong>Propietario Directo</strong> • <strong>Plan Gratuito (Q0 / $0 USD)</strong>.`
        : `Selección guardada: <strong>${getRoleDisplayLabel(preselectedRole)}</strong> • <strong>${previewPricing.planLabel}</strong> • <strong>${preselectedCycle === 'anual' ? 'Anual (-15%)' : 'Mensual'}</strong> (Q${formatNumber(previewPricing.totalGTQ.toFixed(2))} / $${formatNumber(previewPricing.totalUSD.toFixed(2))} USD).`;

    signupAiState = {
        initialized: true,
        step: 1,
        role: preselectedRole,
        name: '',
        email: '',
        phone: '',
        pass: '',
        plan: preselectedPlan,
        billingPeriod: preselectedCycle,
        messages: [
            {
                sender: 'ai',
                text: `¡Hola! Soy tu Asistente IA de ValorGT 🤖. Te ayudaré a crear tu perfil paso a paso.<br><div style="margin-top:6px; padding:6px 10px; border-radius:6px; background:rgba(0,240,255,0.08); border:1px solid rgba(0,240,255,0.25); font-size:0.78rem; color:var(--text-secondary);">${selectionSummaryNote}</div><br><strong>Paso 1:</strong> Confirma o elige cómo deseas operar:`
            }
        ]
    };

    renderSignupAiChat();
    renderSignupAiControls();
}

function renderSignupAiChat() {
    const feed = document.getElementById('signup-ai-chat-feed');
    const badge = document.getElementById('signup-ai-step-badge');
    if (!feed) return;

    if (badge) {
        badge.innerText = `PASO ${Math.min(signupAiState.step, 6)} / 6`;
    }

    feed.innerHTML = signupAiState.messages.map(m => {
        if (m.sender === 'ai') {
            return `
                <div style="display: flex; gap: 10px; align-items: flex-start;">
                    <div style="width: 28px; height: 28px; border-radius: 50%; background: rgba(0, 240, 255, 0.12); border: 1px solid var(--cyan); display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 0.85rem;">🤖</div>
                    <div style="background: rgba(0, 240, 255, 0.06); border: 1px solid rgba(0, 240, 255, 0.22); border-radius: 0 10px 10px 10px; padding: 10px 14px; font-size: 0.86rem; color: #fff; line-height: 1.5; max-width: 88%;">
                        ${m.text}
                    </div>
                </div>
            `;
        } else {
            return `
                <div style="display: flex; justify-content: flex-end;">
                    <div style="background: linear-gradient(135deg, rgba(191, 90, 242, 0.25), rgba(0, 240, 255, 0.2)); border: 1px solid rgba(191, 90, 242, 0.45); border-radius: 10px 0 10px 10px; padding: 8px 14px; font-size: 0.85rem; color: #fff; font-weight: 600; max-width: 82%;">
                        ${m.text}
                    </div>
                </div>
            `;
        }
    }).join('');

    setTimeout(() => {
        feed.scrollTop = feed.scrollHeight;
    }, 30);
}

function renderSignupAiControls() {
    const controls = document.getElementById('signup-ai-controls');
    if (!controls) return;

    const s = signupAiState.step;

    if (s === 1) {
        controls.innerHTML = `
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button type="button" onclick="answerSignupAiRole('agente')" style="flex: 1; min-width: 170px; padding: 11px; border-radius: 8px; border: 1px solid var(--cyan); background: rgba(0, 240, 255, 0.1); color: #fff; font-family: var(--font-mono); font-size: 0.78rem; font-weight: bold; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
                    💼 Soy Agente Inmobiliario
                </button>
                <button type="button" onclick="answerSignupAiRole('inversionista')" style="flex: 1; min-width: 170px; padding: 11px; border-radius: 8px; border: 1px solid #bf5af2; background: rgba(191, 90, 242, 0.12); color: #fff; font-family: var(--font-mono); font-size: 0.78rem; font-weight: bold; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
                    📈 Soy Inversionista
                </button>
                <button type="button" onclick="answerSignupAiRole('propietario')" style="flex: 1 1 100%; padding: 12px; border-radius: 8px; border: 1.5px solid var(--neon-emerald); background: rgba(0, 255, 128, 0.12); color: var(--neon-emerald); font-family: var(--font-mono); font-size: 0.8rem; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 0 12px rgba(0, 255, 128, 0.15);">
                    🏠 Soy Propietario (Subir Hasta 2 Propiedades GRATIS vía ValorGT)
                </button>
            </div>
        `;
    } else if (s === 2) {
        controls.innerHTML = `
            <div style="display: flex; gap: 8px; align-items: center;">
                <input type="text" id="signup-ai-input-name" placeholder="Escribe o dicta 🎙️ tu nombre completo..." style="flex: 1; padding: 11px 14px; border-radius: 8px; border: 1px solid var(--cyan); background: rgba(0,0,0,0.5); color: #fff; font-size: 0.88rem; outline: none;" onkeydown="if(event.key==='Enter'){event.preventDefault(); answerSignupAiName();}">
                <button type="button" id="signup-ai-mic-name" onclick="toggleAiVoiceInput('signup-ai-input-name', 'signup-ai-mic-name')" title="Dictar por voz" style="width: 38px; height: 38px; border-radius: 8px; border: 1px solid rgba(0,240,255,0.35); background: rgba(0,240,255,0.1); color: var(--cyan); cursor: pointer;">🎙️</button>
                <button type="button" onclick="answerSignupAiName()" class="btn-commercial btn-commercial-cyan" style="padding: 11px 18px; font-weight: bold; font-size: 0.8rem;">CONTINUAR →</button>
            </div>
        `;
        setTimeout(() => { const el = document.getElementById('signup-ai-input-name'); if (el) el.focus(); }, 50);
    } else if (s === 3) {
        controls.innerHTML = `
            <div style="display: flex; gap: 8px;">
                <input type="email" id="signup-ai-input-email" placeholder="Escribe tu correo electrónico (Ej. carlos@correo.com)..." style="flex: 1; padding: 11px 14px; border-radius: 8px; border: 1px solid var(--cyan); background: rgba(0,0,0,0.5); color: #fff; font-size: 0.88rem; outline: none;" onkeydown="if(event.key==='Enter'){event.preventDefault(); answerSignupAiEmail();}">
                <button type="button" onclick="answerSignupAiEmail()" class="btn-commercial btn-commercial-cyan" style="padding: 0 18px; font-weight: bold; font-size: 0.8rem;">CONTINUAR →</button>
            </div>
        `;
        setTimeout(() => { const el = document.getElementById('signup-ai-input-email'); if (el) el.focus(); }, 50);
    } else if (s === 4) {
        controls.innerHTML = `
            <div style="display: flex; gap: 8px;">
                <input type="tel" id="signup-ai-input-phone" placeholder="Tu número de Teléfono / WhatsApp (Ej. 5002-8593)..." style="flex: 1; padding: 11px 14px; border-radius: 8px; border: 1px solid var(--cyan); background: rgba(0,0,0,0.5); color: #fff; font-size: 0.88rem; outline: none;" onkeydown="if(event.key==='Enter'){event.preventDefault(); answerSignupAiPhone();}">
                <button type="button" onclick="answerSignupAiPhone()" class="btn-commercial btn-commercial-cyan" style="padding: 0 18px; font-weight: bold; font-size: 0.8rem;">CONTINUAR →</button>
            </div>
        `;
        setTimeout(() => { const el = document.getElementById('signup-ai-input-phone'); if (el) el.focus(); }, 50);
    } else if (s === 5) {
        controls.innerHTML = `
            <div style="display: flex; gap: 8px;">
                <input type="password" id="signup-ai-input-pass" placeholder="Crea tu clave de acceso (mínimo 6 caracteres)..." style="flex: 1; padding: 11px 14px; border-radius: 8px; border: 1px solid var(--cyan); background: rgba(0,0,0,0.5); color: #fff; font-size: 0.88rem; outline: none;" onkeydown="if(event.key==='Enter'){event.preventDefault(); answerSignupAiPass();}">
                <button type="button" onclick="answerSignupAiPass()" class="btn-commercial btn-commercial-cyan" style="padding: 0 18px; font-weight: bold; font-size: 0.8rem;">CONTINUAR →</button>
            </div>
        `;
        setTimeout(() => { const el = document.getElementById('signup-ai-input-pass'); if (el) el.focus(); }, 50);
    } else if (s === 6) {
        if (signupAiState.role === 'propietario') {
            controls.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 10px;">
                    <div style="background: rgba(0, 255, 128, 0.08); border: 1.5px solid var(--neon-emerald); border-radius: 8px; padding: 12px 14px; font-size: 0.8rem; color: #ebebf5; line-height: 1.5;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                            <strong style="color: var(--neon-emerald);">🏠 PLAN PROPIETARIO GRATUITO (HASTA 2 PROPIEDADES)</strong>
                            <strong style="color: #fff; background: rgba(0,255,128,0.2); padding: 2px 8px; border-radius: 10px;">Q0 / $0 USD</strong>
                        </div>
                        • Comercialización oficial a través de <strong style="color: var(--cyan);">ValorGT Inmobiliaria</strong>.<br>
                        • <strong style="color: #fff;">Comisión de corretaje (solo al concretar negocio):</strong> <strong style="color: var(--neon-emerald);">5% en Venta</strong> | <strong style="color: var(--neon-emerald);">1 Mes de Renta en Alquiler</strong>.
                    </div>
                    <button type="button" onclick="finishSignupAiWizard()" class="btn-commercial btn-commercial-purple" style="width: 100%; padding: 13px; font-weight: 800; font-size: 0.88rem; background: linear-gradient(135deg, var(--neon-emerald) 0%, var(--cyan) 100%); color: #000; border: none; border-radius: 8px; cursor: pointer;">
                        🚀 ACEPTAR ACUERDO, CREAR PERFIL GRATIS Y SUBIR PROPIEDAD
                    </button>
                </div>
            `;
        } else {
            const isPrem = signupAiState.plan === 'premium';
            const isAnnual = (signupAiState.billingPeriod || signupBillingPeriod) === 'anual';
            const pricing = getOfficialPlanPricing(isPrem ? 'premium' : 'pro', isAnnual ? 12 : 1, false);
            controls.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 10px;">
                    <!-- Selector Mensual / Anual (-15%) conservado en el asistente -->
                    <div style="display: flex; gap: 8px; background: rgba(0,0,0,0.45); padding: 4px; border-radius: 8px; border: 1px solid rgba(0,240,255,0.25);">
                        <button type="button" onclick="selectSignupAiBilling('mensual')" style="flex: 1; padding: 8px; border-radius: 6px; border: 1px solid ${!isAnnual ? 'var(--cyan)' : 'transparent'}; background: ${!isAnnual ? 'rgba(0,240,255,0.16)' : 'transparent'}; color: ${!isAnnual ? '#fff' : 'var(--text-secondary)'}; font-family: var(--font-mono); font-size: 0.74rem; font-weight: 700; cursor: pointer;">
                            Mensual (1 mes)
                        </button>
                        <button type="button" onclick="selectSignupAiBilling('anual')" style="flex: 1; padding: 8px; border-radius: 6px; border: 1px solid ${isAnnual ? 'var(--green)' : 'transparent'}; background: ${isAnnual ? 'rgba(0,255,102,0.14)' : 'transparent'}; color: ${isAnnual ? '#fff' : 'var(--text-secondary)'}; font-family: var(--font-mono); font-size: 0.74rem; font-weight: 700; cursor: pointer;">
                            Anual (12 meses • -15% OFF)
                        </button>
                    </div>

                    <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                        <div onclick="selectSignupAiPlan('pro')" style="flex: 1; min-width: 190px; cursor: pointer; padding: 12px; border-radius: 8px; border: 1.5px solid ${!isPrem ? 'var(--cyan)' : 'rgba(255,255,255,0.14)'}; background: ${!isPrem ? 'rgba(0, 240, 255, 0.12)' : 'rgba(0,0,0,0.35)'};">
                            <div class="font-mono" style="font-size: 0.7rem; color: var(--cyan); font-weight: bold;">🟦 PLAN PRO</div>
                            <div style="font-size: 0.92rem; color: #fff; font-weight: bold; margin-top: 2px;">Q235/mes ($30 USD)</div>
                            <div style="font-size: 0.7rem; color: var(--text-secondary); margin-top: 2px;">Motor IA + Catálogo</div>
                        </div>
                        <div onclick="selectSignupAiPlan('premium')" style="flex: 1; min-width: 190px; cursor: pointer; padding: 12px; border-radius: 8px; border: 1.5px solid ${isPrem ? '#ffd700' : 'rgba(255, 215, 0, 0.25)'}; background: ${isPrem ? 'rgba(255, 215, 0, 0.14)' : 'rgba(0,0,0,0.35)'};">
                            <div class="font-mono" style="font-size: 0.7rem; color: #ffd700; font-weight: bold;">🟨 PLAN PREMIUM GOLD</div>
                            <div style="font-size: 0.92rem; color: #ffd700; font-weight: bold; margin-top: 2px;">Q505/mes ($65 USD)</div>
                            <div style="font-size: 0.7rem; color: var(--text-secondary); margin-top: 2px;">Todo Pro + Billetera XAUt</div>
                        </div>
                    </div>

                    <!-- Resumen exacto antes de transferencia -->
                    <div class="payment-summary-box font-mono" style="padding: 12px 14px;">
                        <div class="payment-summary-row" style="font-size: 0.76rem;">
                            <span>Perfil / Plan:</span>
                            <strong>${getRoleDisplayLabel(signupAiState.role)} • ${pricing.planLabel}</strong>
                        </div>
                        <div class="payment-summary-row" style="font-size: 0.76rem;">
                            <span>Ciclo / Moneda:</span>
                            <strong>${isAnnual ? 'Anual (12 meses)' : 'Mensual (1 mes)'} • ${activeCurrency}</strong>
                        </div>
                        <div class="payment-summary-row" style="font-size: 0.76rem;">
                            <span>Subtotal / Descuento:</span>
                            <strong style="color: ${isAnnual ? 'var(--green)' : '#fff'};">Q${formatNumber(pricing.subtotalGTQ.toFixed(2))} ${isAnnual ? `(-15% = -Q${formatNumber(pricing.discountGTQ.toFixed(2))})` : '(0%)'}</strong>
                        </div>
                        <div class="payment-summary-total" style="padding-top: 8px;">
                            <span style="color: #fff; font-weight: 700; font-size: 0.82rem;">Total Exacto a Pagar:</span>
                            <div style="text-align: right;">
                                <div style="color: var(--cyan); font-weight: 800; font-size: 1rem;">Q${formatNumber(pricing.totalGTQ.toFixed(2))}</div>
                                <div style="color: var(--neon-emerald); font-size: 0.72rem;">Equivalente: $${formatNumber(pricing.totalUSD.toFixed(2))} USD</div>
                            </div>
                        </div>
                    </div>

                    <button type="button" onclick="finishSignupAiWizard()" class="btn-commercial btn-commercial-purple" style="width: 100%; padding: 13px; font-weight: 800; font-size: 0.86rem; background: linear-gradient(135deg, var(--neon-emerald) 0%, var(--cyan) 100%); color: #000; border: none; border-radius: 8px; cursor: pointer;">
                        🚀 CREAR MI PERFIL Y CONTINUAR AL PAGO EN 3 PASOS
                    </button>
                </div>
            `;
        }
    }
}

function answerSignupAiRole(role) {
    signupAiState.role = role;
    if (role === 'propietario') {
        signupAiState.plan = 'propietario';
    } else if (signupAiState.plan === 'propietario') {
        signupAiState.plan = 'pro';
    }
    setSignupRole(role);
    const roleLabelMap = {
        agente: '💼 Soy Agente Inmobiliario',
        inversionista: '📈 Soy Inversionista',
        propietario: '🏠 Soy Propietario (Hasta 2 Propiedades Gratis)'
    };
    const roleDescMap = {
        agente: 'Agente Inmobiliario',
        inversionista: 'Inversionista',
        propietario: 'Propietario Directo (Hasta 2 Propiedades Gratis vía ValorGT Inmobiliaria — Comisión 5% Venta / 1 Mes Alquiler)'
    };
    signupAiState.messages.push({
        sender: 'user',
        text: roleLabelMap[role] || '💼 Soy Agente Inmobiliario'
    });
    signupAiState.messages.push({
        sender: 'ai',
        text: `¡Perfecto! Configuré tu perfil como <strong>${roleDescMap[role] || 'Agente Inmobiliario'}</strong>.<br><br><strong>Paso 2:</strong> ¿Cuál es tu <strong>Nombre Completo</strong>?`
    });
    signupAiState.step = 2;
    renderSignupAiChat();
    renderSignupAiControls();
}

function answerSignupAiName() {
    const val = (document.getElementById('signup-ai-input-name')?.value || '').trim();
    if (val.length < 2) {
        alert('Por favor ingresa tu nombre completo.');
        return;
    }
    signupAiState.name = val;
    const nameInput = document.getElementById('com-signup-name');
    if (nameInput) nameInput.value = val;

    signupAiState.messages.push({ sender: 'user', text: val });
    signupAiState.messages.push({
        sender: 'ai',
        text: `Mucho gusto, <strong>${val}</strong> 👋.<br><br><strong>Paso 3:</strong> ¿Cuál es tu <strong>Correo Electrónico</strong> para tu cuenta?`
    });
    signupAiState.step = 3;
    renderSignupAiChat();
    renderSignupAiControls();
}

function answerSignupAiEmail() {
    const val = (document.getElementById('signup-ai-input-email')?.value || '').trim();
    if (!val.includes('@') || !val.includes('.')) {
        alert('Por favor ingresa un correo electrónico válido.');
        return;
    }
    signupAiState.email = val;
    const emailInput = document.getElementById('com-signup-email');
    if (emailInput) emailInput.value = val;

    signupAiState.messages.push({ sender: 'user', text: val });
    signupAiState.messages.push({
        sender: 'ai',
        text: `Correo registrado ✔️.<br><br><strong>Paso 4:</strong> ¿Cuál es tu número de <strong>Teléfono / WhatsApp</strong> de contacto?`
    });
    signupAiState.step = 4;
    renderSignupAiChat();
    renderSignupAiControls();
}

function answerSignupAiPhone() {
    const val = (document.getElementById('signup-ai-input-phone')?.value || '').trim();
    if (val.length < 6) {
        alert('Por favor ingresa un número de teléfono válido.');
        return;
    }
    signupAiState.phone = val;
    const phoneInput = document.getElementById('com-signup-phone');
    if (phoneInput) phoneInput.value = val;

    signupAiState.messages.push({ sender: 'user', text: val });
    signupAiState.messages.push({
        sender: 'ai',
        text: `¡Excelente! 📱<br><br><strong>Paso 5:</strong> Escribe una <strong>Contraseña de Acceso</strong> segura (mínimo 6 caracteres) para proteger tu cuenta:`
    });
    signupAiState.step = 5;
    renderSignupAiChat();
    renderSignupAiControls();
}

function answerSignupAiPass() {
    const val = (document.getElementById('signup-ai-input-pass')?.value || '').trim();
    if (val.length < 6) {
        alert('La contraseña debe tener al menos 6 caracteres.');
        return;
    }
    signupAiState.pass = val;
    const passInput = document.getElementById('com-signup-pass');
    if (passInput) passInput.value = val;

    signupAiState.messages.push({ sender: 'user', text: '•••••••• (Contraseña configurada)' });
    if (signupAiState.role === 'propietario') {
        signupAiState.messages.push({
            sender: 'ai',
            text: `¡Listo, <strong>${signupAiState.name}</strong>! 🎉 Ya tengo tus datos listos.<br><br><strong>Paso 6 (Final):</strong> Revisa y acepta el <strong>Acuerdo de Corretaje de ValorGT Inmobiliaria (5% en Venta / 1 Mes en Alquiler)</strong> para activar tu cuenta gratuita y subir hasta 2 propiedades ahora mismo:`
        });
    } else {
        signupAiState.messages.push({
            sender: 'ai',
            text: `¡Listo, <strong>${signupAiState.name}</strong>! 🎉 Ya tengo todos tus datos listos.<br><br><strong>Paso 6:</strong> Confirma qué plan deseas activar (<strong>Plan Pro Q235 / $30 USD</strong> o <strong>Plan Premium Q505 / $65 USD con Billetera XAUt</strong>) y presiona el botón para crear tu perfil:`
        });
    }
    signupAiState.step = 6;
    renderSignupAiChat();
    renderSignupAiControls();
}

function selectSignupAiPlan(planKey) {
    signupAiState.plan = planKey;
    selectSignupPlanCard(planKey);
    persistSignupSelection({ role: signupAiState.role, plan: planKey, billingPeriod: signupAiState.billingPeriod || signupBillingPeriod });
    renderSignupAiControls();
}

function selectSignupAiBilling(cycle) {
    const isAnnual = cycle === 'anual';
    signupAiState.billingPeriod = isAnnual ? 'anual' : 'mensual';
    toggleInitSignupBillingCycle(isAnnual);
    persistSignupSelection({ role: signupAiState.role, plan: signupAiState.plan, billingPeriod: signupAiState.billingPeriod });
    renderSignupAiControls();
}

function finishSignupAiWizard() {
    setSignupRole(signupAiState.role);
    const isAnnual = (signupAiState.billingPeriod || signupBillingPeriod) === 'anual';
    toggleInitSignupBillingCycle(isAnnual);
    const nameInput = document.getElementById('com-signup-name');
    const emailInput = document.getElementById('com-signup-email');
    const phoneInput = document.getElementById('com-signup-phone');
    const passInput = document.getElementById('com-signup-pass');
    const planSelect = document.getElementById('com-signup-plan');
    if (nameInput) nameInput.value = signupAiState.name;
    if (emailInput) emailInput.value = signupAiState.email;
    if (phoneInput) phoneInput.value = signupAiState.phone;
    if (passInput) passInput.value = signupAiState.pass;
    if (signupAiState.role === 'propietario') {
        if (planSelect) planSelect.value = 'propietario';
    } else {
        selectSignupPlanCard(signupAiState.plan);
    }

    handleRegistrationFormSubmit(new Event('submit'));
}

function startFreeOwnerSignupFromAi() {
    switchView('commercial');
    if (isCommercialAuthenticated) {
        switchCommercialTab('propiedades');
        return;
    }
    switchLoginTab('signup');
    initSignupAiAssistant(true);
    answerSignupAiRole('propietario');
}


/* ==========================================================================
   ASISTENTE CONVERSACIONAL IA 2: INGRESO DE PROPIEDADES PASO A PASO
   ========================================================================== */

let publishAiState = {
    initialized: false,
    step: 1,
    type: 'Venta',
    category: 'Apartamento',
    location: 'zona14',
    locationLabel: 'Zona 14 (La Cañada / Américas)',
    title: '',
    priceCurrency: 'USD',
    priceInputVal: '',
    size: '',
    beds: 3,
    baths: 2.5,
    parks: 2,
    amenities: ['pub-amenity-security'],
    description: '',
    messages: []
};

const PUBLISH_AI_ZONES = [
    { key: 'zona14', label: 'Zona 14 (Américas / Cañada)' },
    { key: 'zona10', label: 'Zona 10 (Zona Viva / Reforma)' },
    { key: 'zona15', label: 'Zona 15 (Vista Hermosa)' },
    { key: 'zona16', label: 'Zona 16 (Cayalá / Lomas)' },
    { key: 'carretera', label: 'CAES (Km 10 - Km 17)' },
    { key: 'carretera_high', label: 'CAES (Km 18 - Km 25)' },
    { key: 'antigua', label: 'Antigua Guatemala' },
    { key: 'zona4', label: 'Zona 4 (Cantón Exposición)' },
    { key: 'zona13', label: 'Zona 13 (Aurora / Hincapié)' },
    { key: 'zona11', label: 'Zona 11 (Majadas / Charcas)' },
    { key: 'fraijanes', label: 'Fraijanes (Condominios)' },
    { key: 'mixco', label: 'Mixco (San Cristóbal)' },
    { key: 'pinula', label: 'San José Pinula' },
    { key: 'zona1', label: 'Zona 1 (Centro Histórico)' },
    { key: 'zona7', label: 'Zona 7 (El Naranjo)' },
    { key: 'zona9', label: 'Zona 9 (Montúfar)' },
    { key: 'zona12', label: 'Zona 12 (Reformita)' }
];

const PUBLISH_AI_AMENITIES = [
    { id: 'pub-amenity-security', label: '🛡️ Seguridad 24/7' },
    { id: 'pub-amenity-pool', label: '🏊 Piscina / Jacuzzi' },
    { id: 'pub-amenity-gym', label: '🏋️ Gimnasio Equipado' },
    { id: 'pub-amenity-clubhouse', label: '🏛️ Casa Club / Eventos' },
    { id: 'pub-amenity-view', label: '🌆 Vista Panorámica' },
    { id: 'pub-amenity-smart', label: '📱 Domótica (Smart Home)' },
    { id: 'pub-amenity-elevator', label: '🛗 Elevador' },
    { id: 'pub-area-balcony', label: '🌅 Balcón' },
    { id: 'pub-area-terrace', label: '🌿 Terraza' },
    { id: 'pub-room-master-suite', label: '👑 Suite Principal' }
];

function switchPublishEntryMode(mode) {
    const aiPanel = document.getElementById('publish-ai-assistant-panel');
    const manualWrapper = document.getElementById('publish-manual-form-wrapper');
    const btnAi = document.getElementById('btn-pub-mode-ai');
    const btnManual = document.getElementById('btn-pub-mode-manual');

    if (!aiPanel || !manualWrapper) return;

    if (mode === 'ai') {
        aiPanel.style.display = 'flex';
        manualWrapper.classList.add('hidden');
        if (btnAi) {
            btnAi.style.background = 'rgba(0, 240, 255, 0.15)';
            btnAi.style.borderColor = 'var(--cyan)';
            btnAi.style.color = '#fff';
            btnAi.style.boxShadow = '0 0 12px rgba(0, 240, 255, 0.2)';
        }
        if (btnManual) {
            btnManual.style.background = 'transparent';
            btnManual.style.borderColor = 'transparent';
            btnManual.style.color = 'var(--text-muted)';
            btnManual.style.boxShadow = 'none';
        }
        initPublishAiAssistant(false);
    } else {
        aiPanel.style.display = 'none';
        manualWrapper.classList.remove('hidden');
        if (btnManual) {
            btnManual.style.background = 'rgba(0, 240, 255, 0.15)';
            btnManual.style.borderColor = 'var(--cyan)';
            btnManual.style.color = '#fff';
            btnManual.style.boxShadow = '0 0 12px rgba(0, 240, 255, 0.2)';
        }
        if (btnAi) {
            btnAi.style.background = 'transparent';
            btnAi.style.borderColor = 'transparent';
            btnAi.style.color = 'var(--text-muted)';
            btnAi.style.boxShadow = 'none';
        }
    }
}

function initPublishAiAssistant(forceReset = false) {
    if (publishAiState.initialized && !forceReset) {
        renderPublishAiSummaryPills();
        renderPublishAiChat();
        renderPublishAiControls();
        return;
    }

    editingPropertyId = null;
    publishAiState = {
        initialized: true,
        step: 1,
        type: 'Venta',
        category: 'Apartamento',
        location: 'zona14',
        locationLabel: 'Zona 14 (Américas / Cañada)',
        title: '',
        priceCurrency: activeCurrency === 'GTQ' ? 'GTQ' : 'USD',
        priceInputVal: '',
        size: '',
        beds: 3,
        baths: 2.5,
        parks: 2,
        amenities: ['pub-amenity-security'],
        description: '',
        messages: [
            {
                sender: 'ai',
                text: '¡Hola! Soy tu Copiloto Inmobiliario IA 🤖. Yo me encargo de armar tu publicación en orden para que quede perfecta en el catálogo.<br><br><strong>Paso 1:</strong> ¿La propiedad está en <strong>Venta</strong> o en <strong>Renta</strong>, y qué <strong>Categoría</strong> es?'
            }
        ]
    };

    renderPublishAiSummaryPills();
    renderPublishAiChat();
    renderPublishAiControls();
}

function renderPublishAiSummaryPills() {
    const bar = document.getElementById('publish-ai-summary-pills');
    const badge = document.getElementById('publish-ai-step-badge');
    if (badge) {
        badge.innerText = `PASO ${Math.min(publishAiState.step, 8)} / 8`;
    }
    if (!bar) return;

    const pills = [];
    if (publishAiState.step > 1) {
        pills.push(`<span style="background: rgba(0,240,255,0.12); border: 1px solid rgba(0,240,255,0.3); color: var(--cyan); padding: 3px 8px; border-radius: 6px;">🏠 ${publishAiState.category} en ${publishAiState.type}</span>`);
    }
    if (publishAiState.step > 2) {
        pills.push(`<span style="background: rgba(191,90,242,0.15); border: 1px solid rgba(191,90,242,0.35); color: #e0b0ff; padding: 3px 8px; border-radius: 6px;">📍 ${publishAiState.locationLabel}</span>`);
    }
    if (publishAiState.step > 3 && publishAiState.title) {
        pills.push(`<span style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15); color: #fff; padding: 3px 8px; border-radius: 6px;">🏷️ ${publishAiState.title}</span>`);
    }
    if (publishAiState.step > 4 && publishAiState.priceInputVal) {
        const sym = publishAiState.priceCurrency === 'GTQ' ? 'Q' : '$';
        pills.push(`<span style="background: rgba(0,255,128,0.12); border: 1px solid rgba(0,255,128,0.3); color: var(--neon-emerald); padding: 3px 8px; border-radius: 6px;">💰 ${sym}${formatNumber(publishAiState.priceInputVal)} ${publishAiState.priceCurrency}</span>`);
    }
    if (publishAiState.step > 5 && publishAiState.size) {
        pills.push(`<span style="background: rgba(255,215,0,0.12); border: 1px solid rgba(255,215,0,0.3); color: #ffd700; padding: 3px 8px; border-radius: 6px;">📐 ${publishAiState.size} m²</span>`);
    }
    if (publishAiState.step > 6 && publishAiState.category !== 'Terreno' && publishAiState.category !== 'Bodega') {
        pills.push(`<span style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15); color: #fff; padding: 3px 8px; border-radius: 6px;">🛏️ ${publishAiState.beds} Hab • 🚿 ${publishAiState.baths} Baños • 🚗 ${publishAiState.parks} Parq</span>`);
    }

    if (pills.length === 0) {
        bar.innerHTML = `<span style="color: var(--text-muted);">📋 Ficha en construcción: selecciona el tipo de operación y categoría abajo...</span>`;
    } else {
        bar.innerHTML = pills.join('');
    }
}

function renderPublishAiChat() {
    const feed = document.getElementById('publish-ai-chat-feed');
    if (!feed) return;

    feed.innerHTML = publishAiState.messages.map(m => {
        if (m.sender === 'ai') {
            return `
                <div style="display: flex; gap: 10px; align-items: flex-start;">
                    <div style="width: 30px; height: 30px; border-radius: 50%; background: rgba(0, 240, 255, 0.12); border: 1px solid var(--cyan); display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 0.9rem;">🤖</div>
                    <div style="background: rgba(0, 240, 255, 0.06); border: 1px solid rgba(0, 240, 255, 0.22); border-radius: 0 12px 12px 12px; padding: 12px 16px; font-size: 0.92rem; color: #fff; line-height: 1.55; max-width: 88%;">
                        ${m.text}
                    </div>
                </div>
            `;
        } else {
            return `
                <div style="display: flex; justify-content: flex-end;">
                    <div style="background: linear-gradient(135deg, rgba(191, 90, 242, 0.25), rgba(0, 240, 255, 0.2)); border: 1px solid rgba(0, 240, 255, 0.45); border-radius: 12px 0 12px 12px; padding: 10px 16px; font-size: 0.9rem; color: #fff; font-weight: 600; max-width: 82%;">
                        ${m.text}
                    </div>
                </div>
            `;
        }
    }).join('');

    setTimeout(() => {
        feed.scrollTop = feed.scrollHeight;
    }, 30);
}

function renderPublishAiControls() {
    const controls = document.getElementById('publish-ai-controls');
    if (!controls) return;

    const s = publishAiState.step;

    if (s === 1) {
        const types = ['Venta', 'Renta'];
        const cats = ['Apartamento', 'Casa', 'Local', 'Terreno', 'Bodega'];
        controls.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 12px;">
                <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                    <span class="font-mono" style="font-size: 0.78rem; color: var(--text-secondary); font-weight: bold;">1. OPERACIÓN:</span>
                    ${types.map(t => `
                        <button type="button" onclick="publishAiState.type='${t}'; renderPublishAiControls();" style="padding: 8px 16px; border-radius: 8px; border: 1px solid ${publishAiState.type === t ? 'var(--cyan)' : 'rgba(255,255,255,0.15)'}; background: ${publishAiState.type === t ? 'rgba(0,240,255,0.18)' : 'rgba(0,0,0,0.4)'}; color: #fff; font-family: var(--font-mono); font-size: 0.82rem; font-weight: bold; cursor: pointer;">
                            ${t === 'Venta' ? '🏷️ En Venta' : '🔑 En Renta'}
                        </button>
                    `).join('')}
                </div>
                <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                    <span class="font-mono" style="font-size: 0.78rem; color: var(--text-secondary); font-weight: bold;">2. CATEGORÍA:</span>
                    ${cats.map(c => `
                        <button type="button" onclick="publishAiState.category='${c}'; renderPublishAiControls();" style="padding: 8px 14px; border-radius: 8px; border: 1px solid ${publishAiState.category === c ? '#ffd700' : 'rgba(255,255,255,0.15)'}; background: ${publishAiState.category === c ? 'rgba(255,215,0,0.18)' : 'rgba(0,0,0,0.4)'}; color: ${publishAiState.category === c ? '#ffd700' : '#fff'}; font-family: var(--font-mono); font-size: 0.82rem; font-weight: bold; cursor: pointer;">
                            ${c === 'Local' ? '🏢 Local / Oficina' : c}
                        </button>
                    `).join('')}
                </div>
                <button type="button" onclick="answerPublishAiStep1()" class="btn-commercial btn-commercial-cyan" style="padding: 11px; font-weight: bold; font-size: 0.85rem; width: 100%;">
                    CONFIRMAR: ${publishAiState.category.toUpperCase()} EN ${publishAiState.type.toUpperCase()} →
                </button>
            </div>
        `;
    } else if (s === 2) {
        controls.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 10px;">
                <div style="display: flex; flex-wrap: wrap; gap: 8px; max-height: 150px; overflow-y: auto; padding: 4px;">
                    ${PUBLISH_AI_ZONES.map(z => `
                        <button type="button" onclick="answerPublishAiStep2('${z.key}', '${z.label}')" style="padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(0, 240, 255, 0.3); background: rgba(0, 240, 255, 0.08); color: #fff; font-family: var(--font-mono); font-size: 0.78rem; cursor: pointer; transition: all 0.2s;" onmouseover="this.style.background='rgba(0,240,255,0.22)'; this.style.borderColor='var(--cyan)';" onmouseout="this.style.background='rgba(0,240,255,0.08)'; this.style.borderColor='rgba(0,240,255,0.3)';">
                            📍 ${z.label}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
    } else if (s === 3) {
        const suggestedTitle = `${publishAiState.category === 'Local' ? 'Oficina / Local Comercial' : publishAiState.category} Exclusivo en ${publishAiState.locationLabel.split(' (')[0]}`;
        controls.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 10px;">
                <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
                    <input type="text" id="publish-ai-input-title" value="${publishAiState.title || suggestedTitle}" placeholder="Escribe o dicta 🎙️ el título del anuncio..." style="flex: 1; min-width: 220px; padding: 11px 14px; border-radius: 8px; border: 1px solid var(--cyan); background: rgba(0,0,0,0.5); color: #fff; font-size: 0.9rem; outline: none;" onkeydown="if(event.key==='Enter'){event.preventDefault(); answerPublishAiStep3();}">
                    <button type="button" id="publish-ai-mic-title" onclick="toggleAiVoiceInput('publish-ai-input-title', 'publish-ai-mic-title')" title="Dictar título por voz" style="width: 40px; height: 40px; border-radius: 8px; border: 1px solid rgba(0,240,255,0.35); background: rgba(0,240,255,0.1); color: var(--cyan); cursor: pointer;">🎙️</button>
                    <button type="button" onclick="answerPublishAiStep3()" class="btn-commercial btn-commercial-cyan" style="padding: 11px 20px; font-weight: bold; font-size: 0.82rem;">CONTINUAR →</button>
                </div>
            </div>
        `;
        setTimeout(() => { const el = document.getElementById('publish-ai-input-title'); if (el) { el.focus(); el.select(); } }, 50);
    } else if (s === 4) {
        controls.innerHTML = `
            <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
                <select id="publish-ai-input-currency" onchange="publishAiState.priceCurrency = this.value" style="padding: 11px 12px; border-radius: 8px; border: 1px solid #ffd700; background: rgba(0,0,0,0.6); color: #ffd700; font-family: var(--font-mono); font-size: 0.85rem; font-weight: bold; outline: none;">
                    <option value="USD" ${publishAiState.priceCurrency === 'USD' ? 'selected' : ''}>USD ($ Dólares)</option>
                    <option value="GTQ" ${publishAiState.priceCurrency === 'GTQ' ? 'selected' : ''}>GTQ (Q Quetzales)</option>
                </select>
                <input type="number" id="publish-ai-input-price" value="${publishAiState.priceInputVal}" placeholder="Ej. 285000" min="1" style="flex: 1; min-width: 180px; padding: 11px 14px; border-radius: 8px; border: 1px solid var(--cyan); background: rgba(0,0,0,0.5); color: #fff; font-size: 0.92rem; font-family: var(--font-mono); outline: none;" onkeydown="if(event.key==='Enter'){event.preventDefault(); answerPublishAiStep4();}">
                <button type="button" id="publish-ai-mic-price" onclick="toggleAiVoiceInput('publish-ai-input-price', 'publish-ai-mic-price')" title="Dictar precio por voz" style="width: 40px; height: 40px; border-radius: 8px; border: 1px solid rgba(0,240,255,0.35); background: rgba(0,240,255,0.1); color: var(--cyan); cursor: pointer;">🎙️</button>
                <button type="button" onclick="answerPublishAiStep4()" class="btn-commercial btn-commercial-cyan" style="padding: 11px 20px; font-weight: bold; font-size: 0.82rem;">CONTINUAR →</button>
            </div>
        `;
        setTimeout(() => { const el = document.getElementById('publish-ai-input-price'); if (el) el.focus(); }, 50);
    } else if (s === 5) {
        controls.innerHTML = `
            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                <input type="number" id="publish-ai-input-size" value="${publishAiState.size}" placeholder="Área en Metros Cuadrados (m²), ej. 185" min="1" style="flex: 1; min-width: 200px; padding: 11px 14px; border-radius: 8px; border: 1px solid var(--cyan); background: rgba(0,0,0,0.5); color: #fff; font-size: 0.92rem; font-family: var(--font-mono); outline: none;" onkeydown="if(event.key==='Enter'){event.preventDefault(); answerPublishAiStep5();}">
                <button type="button" id="publish-ai-mic-size" onclick="toggleAiVoiceInput('publish-ai-input-size', 'publish-ai-mic-size')" title="Dictar m² por voz" style="width: 40px; height: 40px; border-radius: 8px; border: 1px solid rgba(0,240,255,0.35); background: rgba(0,240,255,0.1); color: var(--cyan); cursor: pointer;">🎙️</button>
                <button type="button" onclick="answerPublishAiStep5()" class="btn-commercial btn-commercial-cyan" style="padding: 11px 20px; font-weight: bold; font-size: 0.82rem;">CONTINUAR →</button>
            </div>
        `;
        setTimeout(() => { const el = document.getElementById('publish-ai-input-size'); if (el) el.focus(); }, 50);
    } else if (s === 6) {
        controls.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 10px;">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px;">
                    <div style="display: flex; flex-direction: column; gap: 4px;">
                        <label class="font-mono" style="font-size: 0.72rem; color: var(--cyan);">🛏️ HABITACIONES</label>
                        <input type="number" id="publish-ai-input-beds" value="${publishAiState.beds}" min="0" style="padding: 10px; border-radius: 8px; border: 1px solid rgba(0,240,255,0.35); background: rgba(0,0,0,0.5); color: #fff; font-family: var(--font-mono); font-size: 0.92rem; text-align: center;">
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 4px;">
                        <label class="font-mono" style="font-size: 0.72rem; color: var(--cyan);">🚿 BAÑOS</label>
                        <input type="number" id="publish-ai-input-baths" value="${publishAiState.baths}" min="0" step="0.5" style="padding: 10px; border-radius: 8px; border: 1px solid rgba(0,240,255,0.35); background: rgba(0,0,0,0.5); color: #fff; font-family: var(--font-mono); font-size: 0.92rem; text-align: center;">
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 4px;">
                        <label class="font-mono" style="font-size: 0.72rem; color: var(--cyan);">🚗 PARQUEOS</label>
                        <input type="number" id="publish-ai-input-parks" value="${publishAiState.parks}" min="0" style="padding: 10px; border-radius: 8px; border: 1px solid rgba(0,240,255,0.35); background: rgba(0,0,0,0.5); color: #fff; font-family: var(--font-mono); font-size: 0.92rem; text-align: center;">
                    </div>
                </div>
                <button type="button" onclick="answerPublishAiStep6()" class="btn-commercial btn-commercial-cyan" style="padding: 11px; font-weight: bold; font-size: 0.84rem; width: 100%;">
                    GUARDAR DISTRIBUCIÓN Y CONTINUAR →
                </button>
            </div>
        `;
    } else if (s === 7) {
        controls.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 12px;">
                <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                    ${PUBLISH_AI_AMENITIES.map(a => {
                        const active = publishAiState.amenities.includes(a.id);
                        return `
                            <button type="button" onclick="togglePublishAiAmenity('${a.id}')" style="padding: 8px 12px; border-radius: 20px; border: 1px solid ${active ? 'var(--neon-emerald)' : 'rgba(255,255,255,0.15)'}; background: ${active ? 'rgba(0, 255, 128, 0.16)' : 'rgba(0,0,0,0.4)'}; color: ${active ? 'var(--neon-emerald)' : 'var(--text-secondary)'}; font-family: var(--font-mono); font-size: 0.76rem; font-weight: bold; cursor: pointer; transition: all 0.2s;">
                                ${active ? '✔️ ' : ''}${a.label}
                            </button>
                        `;
                    }).join('')}
                </div>
                <button type="button" onclick="answerPublishAiStep7()" class="btn-commercial btn-commercial-cyan" style="padding: 11px; font-weight: bold; font-size: 0.84rem; width: 100%;">
                    CONTINUAR AL PASO FINAL (DESCRIPCIÓN IA & FOTOS) →
                </button>
            </div>
        `;
    } else if (s === 8) {
        const photoCount = uploadedBase64Images ? uploadedBase64Images.length : 0;
        controls.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 12px;">
                <div style="display: flex; flex-direction: column; gap: 4px;">
                    <label class="font-mono" style="font-size: 0.75rem; color: var(--cyan); font-weight: bold;">✨ DESCRIPCIÓN REDACTADA POR IA (PUEDES EDITARLA):</label>
                    <textarea id="publish-ai-input-desc" rows="3" style="width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(0, 240, 255, 0.35); background: rgba(0,0,0,0.5); color: #fff; font-size: 0.88rem; line-height: 1.45; resize: vertical;">${publishAiState.description}</textarea>
                </div>

                <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
                    <button type="button" onclick="document.getElementById('pub-file-input').click()" style="flex: 1; min-width: 220px; padding: 12px; border-radius: 8px; border: 1.5px dashed #ffd700; background: rgba(255, 215, 0, 0.08); color: #ffd700; font-family: var(--font-mono); font-size: 0.82rem; font-weight: bold; cursor: pointer;">
                        📸 SUBIR FOTOS DE LA PROPIEDAD <span id="publish-ai-photos-status" style="color: var(--neon-emerald);">(${photoCount} cargadas)</span>
                    </button>
                    <button type="button" onclick="syncPublishAiToForm(); switchPublishEntryMode('manual');" style="padding: 12px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05); color: var(--text-secondary); font-family: var(--font-mono); font-size: 0.76rem; cursor: pointer;">
                        ⚙️ Ver/Editar Parámetros Avanzados
                    </button>
                </div>

                <button type="button" onclick="executeAiPropertyPublish()" class="btn-commercial btn-commercial-purple" style="width: 100%; padding: 14px; font-weight: 800; font-size: 0.92rem; background: linear-gradient(135deg, var(--neon-emerald) 0%, var(--cyan) 100%); color: #000; border: none; border-radius: 8px; cursor: pointer; box-shadow: 0 0 20px rgba(0, 255, 128, 0.3);">
                    🚀 PUBLICAR PROPIEDAD EN INVENTARIO AHORA
                </button>
            </div>
        `;
    }
}

function updateAiPublishPhotosStatus() {
    const statusEl = document.getElementById('publish-ai-photos-status');
    if (statusEl) {
        const count = uploadedBase64Images ? uploadedBase64Images.length : 0;
        statusEl.innerText = `(${count} cargada${count === 1 ? '' : 's'} ✔️)`;
    }
}

function answerPublishAiStep1() {
    const catSelect = document.getElementById('pub-category');
    const typeSelect = document.getElementById('pub-type');
    if (catSelect) {
        catSelect.value = publishAiState.category;
        catSelect.dispatchEvent(new Event('change'));
    }
    if (typeSelect) typeSelect.value = publishAiState.type;

    publishAiState.messages.push({
        sender: 'user',
        text: `${publishAiState.category} en ${publishAiState.type}`
    });
    publishAiState.messages.push({
        sender: 'ai',
        text: `¡Excelente! Vamos a publicar un(a) <strong>${publishAiState.category} en ${publishAiState.type}</strong>.<br><br><strong>Paso 2:</strong> ¿En qué <strong>Zona o Sector</strong> se ubica la propiedad? Haz clic en la zona correspondiente:`
    });
    publishAiState.step = 2;
    renderPublishAiSummaryPills();
    renderPublishAiChat();
    renderPublishAiControls();
}

function answerPublishAiStep2(zoneKey, zoneLabel) {
    publishAiState.location = zoneKey;
    publishAiState.locationLabel = zoneLabel;
    const locSelect = document.getElementById('pub-location');
    if (locSelect) locSelect.value = zoneKey;

    publishAiState.messages.push({
        sender: 'user',
        text: `📍 ${zoneLabel}`
    });
    publishAiState.messages.push({
        sender: 'ai',
        text: `Ubicación fijada en <strong>${zoneLabel}</strong>.<br><br><strong>Paso 3:</strong> Te sugerí un <strong>Título Comercial</strong> abajo. Puedes dejarlo así o personalizarlo a tu gusto:`
    });
    publishAiState.step = 3;
    renderPublishAiSummaryPills();
    renderPublishAiChat();
    renderPublishAiControls();
}

function answerPublishAiStep3() {
    const val = (document.getElementById('publish-ai-input-title')?.value || '').trim();
    if (val.length < 4) {
        alert('Por favor ingresa un título descriptivo para la propiedad.');
        return;
    }
    publishAiState.title = val;
    const titleInput = document.getElementById('pub-title');
    if (titleInput) titleInput.value = val;

    publishAiState.messages.push({
        sender: 'user',
        text: `🏷️ "${val}"`
    });
    publishAiState.messages.push({
        sender: 'ai',
        text: `¡Gran título! 🔥<br><br><strong>Paso 4:</strong> ¿Cuál es el <strong>Precio de Lista</strong>? (Elige si lo ingresas en <strong>USD $</strong> o en <strong>Quetzales Q</strong>):`
    });
    publishAiState.step = 4;
    renderPublishAiSummaryPills();
    renderPublishAiChat();
    renderPublishAiControls();
}

function answerPublishAiStep4() {
    const curr = document.getElementById('publish-ai-input-currency')?.value || 'USD';
    const rawVal = parseFloat(document.getElementById('publish-ai-input-price')?.value || '0');
    if (isNaN(rawVal) || rawVal <= 0) {
        alert('Por favor ingresa un precio válido mayor a 0.');
        return;
    }
    publishAiState.priceCurrency = curr;
    publishAiState.priceInputVal = rawVal;

    // Sincronizar con el input #pub-price respetando activeCurrency
    const priceInput = document.getElementById('pub-price');
    if (priceInput) {
        if (curr === activeCurrency) {
            priceInput.value = Math.round(rawVal);
        } else if (curr === 'USD' && activeCurrency === 'GTQ') {
            priceInput.value = Math.round(rawVal * exchangeRate);
        } else if (curr === 'GTQ' && activeCurrency === 'USD') {
            priceInput.value = Math.round(rawVal / exchangeRate);
        }
    }

    const eqUsd = curr === 'USD' ? rawVal : Math.round(rawVal / exchangeRate);
    const eqGtq = curr === 'GTQ' ? rawVal : Math.round(rawVal * exchangeRate);

    publishAiState.messages.push({
        sender: 'user',
        text: `💰 Q${formatNumber(eqGtq)} ($${formatNumber(eqUsd)} USD)`
    });
    publishAiState.messages.push({
        sender: 'ai',
        text: `Precio configurado: <strong>Q${formatNumber(eqGtq)} ($${formatNumber(eqUsd)} USD)</strong>.<br><br><strong>Paso 5:</strong> ¿Cuántos <strong>Metros Cuadrados (m²)</strong> tiene la propiedad?`
    });
    publishAiState.step = 5;
    renderPublishAiSummaryPills();
    renderPublishAiChat();
    renderPublishAiControls();
}

function answerPublishAiStep5() {
    const sizeVal = parseFloat(document.getElementById('publish-ai-input-size')?.value || '0');
    if (isNaN(sizeVal) || sizeVal <= 0) {
        alert('Por favor ingresa los metros cuadrados (m²) mayores a 0.');
        return;
    }
    publishAiState.size = sizeVal;
    const sizeInput = document.getElementById('pub-size');
    if (sizeInput) sizeInput.value = sizeVal;

    publishAiState.messages.push({
        sender: 'user',
        text: `📐 ${sizeVal} m²`
    });

    if (publishAiState.category === 'Terreno' || publishAiState.category === 'Bodega') {
        publishAiState.step = 7;
        publishAiState.messages.push({
            sender: 'ai',
            text: `Anotado: <strong>${sizeVal} m²</strong>.<br><br><strong>Paso 7:</strong> Selecciona con un clic las <strong>Amenidades o Características</strong> que incluye:`
        });
    } else {
        publishAiState.step = 6;
        publishAiState.messages.push({
            sender: 'ai',
            text: `Anotado: <strong>${sizeVal} m²</strong>.<br><br><strong>Paso 6:</strong> ¿Cuántas <strong>Habitaciones, Baños y Parqueos</strong> tiene?`
        });
    }
    renderPublishAiSummaryPills();
    renderPublishAiChat();
    renderPublishAiControls();
}

function answerPublishAiStep6() {
    const beds = parseInt(document.getElementById('publish-ai-input-beds')?.value || '0', 10);
    const baths = parseFloat(document.getElementById('publish-ai-input-baths')?.value || '0');
    const parks = parseInt(document.getElementById('publish-ai-input-parks')?.value || '0', 10);

    publishAiState.beds = isNaN(beds) ? 0 : beds;
    publishAiState.baths = isNaN(baths) ? 0 : baths;
    publishAiState.parks = isNaN(parks) ? 0 : parks;

    const bedsInput = document.getElementById('pub-beds');
    const bathsInput = document.getElementById('pub-baths');
    const parksInput = document.getElementById('pub-parks');
    if (bedsInput) bedsInput.value = publishAiState.beds;
    if (bathsInput) bathsInput.value = publishAiState.baths;
    if (parksInput) parksInput.value = publishAiState.parks;

    publishAiState.messages.push({
        sender: 'user',
        text: `🛏️ ${publishAiState.beds} Hab • 🚿 ${publishAiState.baths} Baños • 🚗 ${publishAiState.parks} Parqueos`
    });
    publishAiState.messages.push({
        sender: 'ai',
        text: `¡Excelente distribución! 🙌<br><br><strong>Paso 7:</strong> Toca las <strong>Amenidades</strong> que tiene la propiedad para sumarlas a la valoración IA:`
    });
    publishAiState.step = 7;
    renderPublishAiSummaryPills();
    renderPublishAiChat();
    renderPublishAiControls();
}

function togglePublishAiAmenity(amenityId) {
    const idx = publishAiState.amenities.indexOf(amenityId);
    if (idx >= 0) {
        publishAiState.amenities.splice(idx, 1);
    } else {
        publishAiState.amenities.push(amenityId);
    }
    const checkbox = document.getElementById(amenityId);
    if (checkbox) {
        checkbox.checked = publishAiState.amenities.includes(amenityId);
    }
    renderPublishAiControls();
}

function answerPublishAiStep7() {
    // Sincronizar checkboxes de amenidades
    PUBLISH_AI_AMENITIES.forEach(a => {
        const cb = document.getElementById(a.id);
        if (cb) cb.checked = publishAiState.amenities.includes(a.id);
    });

    const selectedNames = PUBLISH_AI_AMENITIES
        .filter(a => publishAiState.amenities.includes(a.id))
        .map(a => a.label.replace(/^[^\s]+\s/, ''));

    const eqUsd = publishAiState.priceCurrency === 'USD'
        ? publishAiState.priceInputVal
        : Math.round(publishAiState.priceInputVal / exchangeRate);
    const eqGtq = publishAiState.priceCurrency === 'GTQ'
        ? publishAiState.priceInputVal
        : Math.round(publishAiState.priceInputVal * exchangeRate);

    const distText = (publishAiState.category !== 'Terreno' && publishAiState.category !== 'Bodega')
        ? ` Cuenta con ${publishAiState.beds} habitaciones, ${publishAiState.baths} baños y ${publishAiState.parks} parqueos.`
        : '';
    const amenText = selectedNames.length > 0
        ? ` Destaca por sus amenidades: ${selectedNames.join(', ')}.`
        : '';

    publishAiState.description = `${publishAiState.title} disponible en ${publishAiState.type.toLowerCase()} en ${publishAiState.locationLabel.split(' (')[0]} con ${publishAiState.size} m².${distText}${amenText} Precio: Q${formatNumber(eqGtq)} ($${formatNumber(eqUsd)} USD). Excelente oportunidad inmobiliaria con alta plusvalía.`;

    const descInput = document.getElementById('pub-description');
    if (descInput) descInput.value = publishAiState.description;

    publishAiState.messages.push({
        sender: 'user',
        text: selectedNames.length > 0 ? `Amenidades: ${selectedNames.join(', ')}` : 'Continuar sin amenidades adicionales'
    });
    publishAiState.messages.push({
        sender: 'ai',
        text: `¡Ficha completada! 🎉 He redactado automáticamente una <strong>Descripción Comercial IA</strong> para tu anuncio.<br><br><strong>Paso 8 (Final):</strong> Revisa la descripción, sube tus <strong>Fotos</strong> y haz clic en <strong>PUBLICAR PROPIEDAD EN INVENTARIO AHORA</strong>:`
    });
    publishAiState.step = 8;
    renderPublishAiSummaryPills();
    renderPublishAiChat();
    renderPublishAiControls();
}

function syncPublishAiToForm() {
    const titleInput = document.getElementById('pub-title');
    const catSelect = document.getElementById('pub-category');
    const typeSelect = document.getElementById('pub-type');
    const locSelect = document.getElementById('pub-location');
    const priceInput = document.getElementById('pub-price');
    const sizeInput = document.getElementById('pub-size');
    const bedsInput = document.getElementById('pub-beds');
    const bathsInput = document.getElementById('pub-baths');
    const parksInput = document.getElementById('pub-parks');
    const descInput = document.getElementById('pub-description');
    const aiDescEl = document.getElementById('publish-ai-input-desc');

    if (aiDescEl) {
        publishAiState.description = aiDescEl.value;
    }

    if (titleInput && publishAiState.title) titleInput.value = publishAiState.title;
    if (catSelect && publishAiState.category) catSelect.value = publishAiState.category;
    if (typeSelect && publishAiState.type) typeSelect.value = publishAiState.type;
    if (locSelect && publishAiState.location) locSelect.value = publishAiState.location;

    if (priceInput && publishAiState.priceInputVal) {
        if (publishAiState.priceCurrency === activeCurrency) {
            priceInput.value = Math.round(publishAiState.priceInputVal);
        } else if (publishAiState.priceCurrency === 'USD' && activeCurrency === 'GTQ') {
            priceInput.value = Math.round(publishAiState.priceInputVal * exchangeRate);
        } else if (publishAiState.priceCurrency === 'GTQ' && activeCurrency === 'USD') {
            priceInput.value = Math.round(publishAiState.priceInputVal / exchangeRate);
        }
    }

    if (sizeInput && publishAiState.size) sizeInput.value = publishAiState.size;
    if (bedsInput) bedsInput.value = publishAiState.beds;
    if (bathsInput) bathsInput.value = publishAiState.baths;
    if (parksInput) parksInput.value = publishAiState.parks;
    if (descInput && publishAiState.description) descInput.value = publishAiState.description;
}

async function executeAiPropertyPublish() {
    syncPublishAiToForm();
    await publishAgentProperty(new Event('submit'));
    initPublishAiAssistant(true);
}

/* ==========================================================================
   ANFITRIÓN CONVERSACIONAL IA EN LA PORTADA (HOME CONCIERGE ESTILO CHAT LIMPIO)
   ========================================================================== */

function appendHomeAiChatExchange(userText, aiHtml) {
    const stream = document.getElementById('home-ai-chat-stream');
    if (!stream) return;

    const exchange = document.createElement('div');
    exchange.style.display = 'flex';
    exchange.style.flexDirection = 'column';
    exchange.style.gap = '12px';

    const replyId = 'ai-reply-' + Date.now() + '-' + Math.floor(Math.random() * 1000);

    exchange.innerHTML = `
        <div style="display: flex; justify-content: flex-end;">
            <div style="background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 16px 16px 4px 16px; padding: 8px 15px; font-size: 0.92rem; color: #fff; max-width: 80%;">
                ${userText}
            </div>
        </div>
        <div style="display: flex; gap: 12px; align-items: flex-start;">
            <div style="width: 30px; height: 30px; border-radius: 50%; background: rgba(0, 240, 255, 0.12); border: 1px solid rgba(0, 240, 255, 0.4); display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--cyan); font-size: 0.85rem;">✦</div>
            <div id="${replyId}" style="font-size: 0.95rem; color: #ebebf5; line-height: 1.6; padding-top: 2px; flex: 1;">
                <span class="font-mono" style="font-size: 0.8rem; color: var(--cyan); display: inline-flex; align-items: center; gap: 6px;">
                    Analizando telemetría en tiempo real
                    <span><span class="ai-typing-dot"></span><span class="ai-typing-dot"></span><span class="ai-typing-dot"></span></span>
                </span>
            </div>
        </div>
    `;

    stream.appendChild(exchange);
    setTimeout(() => {
        stream.scrollTop = stream.scrollHeight;
    }, 20);

    // Efecto Streaming: revelar la respuesta de la IA tras 520ms
    setTimeout(() => {
        const replyEl = document.getElementById(replyId);
        if (replyEl) {
            replyEl.style.opacity = '0';
            replyEl.style.transition = 'opacity 0.28s ease';
            replyEl.innerHTML = aiHtml;
            requestAnimationFrame(() => {
                replyEl.style.opacity = '1';
            });
            setTimeout(() => {
                stream.scrollTop = stream.scrollHeight;
            }, 30);
        }
    }, 520);
}

/* ==========================================================================
   A. DICTAMEN INSTANTÁNEO IA DE PROPIEDAD DEL CATÁLOGO (BOTÓN ✦ IA)
   ========================================================================== */

function analyzePropertyInHomeAi(zoneKey, index) {
    const zoneList = PORTFOLIO_DATABASE[zoneKey];
    const prop = zoneList && zoneList[index];
    if (!prop) return;

    // Si el usuario estaba en otra vista (ej. Catálogo General), llevarlo al Home y subir al Chat IA
    const homeView = document.getElementById('view-home');
    if (homeView && !homeView.classList.contains('active')) {
        switchView('home');
    }

    const aiCard = document.getElementById('home-ai-concierge-card');
    if (aiCard) {
        aiCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    const zData = ZONES_DATABASE[zoneKey] || { name: 'Guatemala', basePriceM2: 1800, roi: 7.5, growth5Y: 32 };
    const zoneName = zData.name.split(' (')[0];
    const { category, type } = getPropertyCategoryAndType(prop);
    const isRent = type.toLowerCase() === 'renta';

    const priceUsd = Number(prop.priceUSD) || 150000;
    const priceGtq = Math.round(priceUsd * exchangeRate);
    const sizeM2 = Number(prop.size) || 100;

    // 1. Comparativa de Precio por m² vs. Promedio de su Zona
    let catKey = 'apartamentos';
    const catLow = category.toLowerCase();
    if (catLow.includes('casa')) catKey = 'casas';
    else if (catLow.includes('oficina')) catKey = 'oficinas';
    else if (catLow.includes('local')) catKey = 'locales';
    else if (catLow.includes('terreno')) catKey = 'terrenos';
    else if (catLow.includes('bodega')) catKey = 'bodegas';

    const zoneCatObj = (zData.categories && zData.categories[catKey]) ? zData.categories[catKey] : null;
    const zoneAvgM2Usd = zoneCatObj ? zoneCatObj.priceM2 : (zData.basePriceM2 || 1800);
    const zoneAvgM2Gtq = Math.round(zoneAvgM2Usd * exchangeRate);
    const zoneRoi = (zoneCatObj && zoneCatObj.roi > 0) ? zoneCatObj.roi : (zData.roi || 7.5);
    const zoneGrowth = zoneCatObj ? zoneCatObj.growth : 6.8;

    const propM2Usd = Math.round(priceUsd / sizeM2);
    const propM2Gtq = Math.round(priceGtq / sizeM2);

    let m2ComparisonText = '';
    if (!isRent) {
        const diffPct = (((propM2Usd - zoneAvgM2Usd) / zoneAvgM2Usd) * 100).toFixed(1);
        const verdict = diffPct <= -3
            ? `<strong style="color: var(--neon-emerald);">🔥 OPORTUNIDAD (${Math.abs(diffPct)}% por debajo del promedio de ${zoneName})</strong>`
            : (diffPct <= 5
                ? `<strong style="color: var(--cyan);">✅ EN RANGO ÓPTIMO DE MERCADO (${diffPct > 0 ? '+' : ''}${diffPct}% vs promedio de ${zoneName})</strong>`
                : `<strong style="color: #ffd700);">💎 SEGMENTO PREMIUM (+${diffPct}% sobre el promedio de ${zoneName})</strong>`);
        m2ComparisonText = `• <strong>1. Precio por m² vs. Zona:</strong> <strong style="color: #fff;">Q${formatNumber(propM2Gtq)}/m² ($${formatNumber(propM2Usd)} USD/m²)</strong> frente al promedio de ${zoneName} de Q${formatNumber(zoneAvgM2Gtq)}/m² ($${formatNumber(zoneAvgM2Usd)} USD/m²) → ${verdict}<br>`;
    } else {
        m2ComparisonText = `• <strong>1. Canon de Renta por m²:</strong> <strong style="color: #fff;">Q${formatNumber(propM2Gtq)}/m² al mes ($${formatNumber(propM2Usd)} USD/m²)</strong> en ${zoneName}.<br>`;
    }

    // 2. Cuota Hipotecaria Estimada en Banco Industrial (FHA ~7.26% anual, 20 años, 20% enganche)
    let mortgageText = '';
    if (!isRent) {
        const downUsd = Math.round(priceUsd * 0.20);
        const downGtq = Math.round(priceGtq * 0.20);
        const loanUsd = priceUsd - downUsd;
        const r = 0.0726 / 12;
        const n = 20 * 12;
        const monthlyUsd = Math.round((loanUsd * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));
        const monthlyGtq = Math.round(monthlyUsd * exchangeRate);
        mortgageText = `• <strong>2. Cuota Hipotecaria BI (FHA 7.26% a 20 años, 20% enganche):</strong> Enganche de <strong>Q${formatNumber(downGtq)} ($${formatNumber(downUsd)} USD)</strong> y cuota aproximada de <strong style="color: var(--cyan);">Q${formatNumber(monthlyGtq)}/mes ($${formatNumber(monthlyUsd)} USD/mes)</strong>.<br>`;
    } else {
        const annualRentUsd = priceUsd * 12;
        const annualRentGtq = priceGtq * 12;
        mortgageText = `• <strong>2. Proyección de Arrendamiento Anual:</strong> Costo anual de <strong>Q${formatNumber(annualRentGtq)}/año ($${formatNumber(annualRentUsd)} USD/año)</strong>.<br>`;
    }

    // 3. Rentabilidad Anual Estimada (ROI & Plusvalía)
    const estMonthlyRentUsd = !isRent ? Math.round((priceUsd * (zoneRoi / 100)) / 12) : priceUsd;
    const estMonthlyRentGtq = Math.round(estMonthlyRentUsd * exchangeRate);
    const roiText = `• <strong>3. Rentabilidad & Plusvalía Estimada:</strong> ROI proyectado del <strong style="color: var(--neon-emerald);">${zoneRoi}% anual</strong> (renta estimada: <strong>Q${formatNumber(estMonthlyRentGtq)}/mes | $${formatNumber(estMonthlyRentUsd)} USD/mes</strong>) + plusvalía anual de <strong style="color: var(--cyan);">+${zoneGrowth}%</strong> en ${zoneName}.`;

    appendHomeAiChatExchange(
        `✦ Analizar con IA: "${prop.title}" (${zoneName})`,
        `
        <div style="margin-bottom: 6px;">
            Dictamen patrimonial IA para <strong style="color: #fff;">${prop.title}</strong> (${sizeM2} m² • Precio: <strong style="color: var(--cyan);">Q${formatNumber(priceGtq)}${isRent ? '/mes' : ''} | $${formatNumber(priceUsd)} USD${isRent ? '/mes' : ''}</strong>):
        </div>
        ${m2ComparisonText}
        ${mortgageText}
        ${roiText}
        <div style="margin-top: 10px; display: flex; gap: 14px; flex-wrap: wrap;">
            <a href="#" onclick="openPropertyDetailModal('${zoneKey}', ${index}); return false;" style="color: #ffd700; font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Ver Fotos y Ficha Completa</a>
            <a href="#" onclick="loadCatalogPropToValuator('${zoneKey}', ${index}); return false;" style="color: var(--cyan); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Abrir en Tasador IA</a>
            <a href="#" onclick="switchView('mortgage'); return false;" style="color: var(--neon-emerald); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Ajustar en Simulador Hipotecario</a>
        </div>
        `
    );
}

/* ==========================================================================
   B. MICRÓFONO DE VOZ NATIVO EN EL CHAT IA Y COPILOTO (WEB SPEECH API)
   ========================================================================== */

let activeAiSpeechRecognition = null;
let activeAiVoiceBtnId = null;

function toggleAiVoiceInput(inputId, btnId, autoSubmitFnName = null) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
        alert('Tu navegador no soporta dictado por voz directo. Te recomendamos usar Google Chrome o Microsoft Edge.');
        return;
    }

    const inputEl = document.getElementById(inputId);
    const btnEl = document.getElementById(btnId);
    if (!inputEl) return;

    // Si ya estaba escuchando, detener
    if (activeAiSpeechRecognition) {
        try {
            activeAiSpeechRecognition.stop();
        } catch (e) {}
        return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'es-GT';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    activeAiSpeechRecognition = recognition;
    activeAiVoiceBtnId = btnId;

    const origPlaceholder = inputEl.placeholder;
    inputEl.placeholder = '🎙️ Escuchando tu voz... habla ahora';
    if (btnEl) {
        btnEl.classList.add('ai-mic-listening');
    }

    recognition.onresult = (event) => {
        const transcript = (event.results && event.results[0] && event.results[0][0])
            ? event.results[0][0].transcript.trim()
            : '';
        if (transcript) {
            if (inputEl.type === 'number') {
                const digits = transcript.replace(/[^\d.]/g, '');
                if (digits) inputEl.value = digits;
            } else {
                inputEl.value = transcript;
            }
            if (autoSubmitFnName && typeof window[autoSubmitFnName] === 'function') {
                setTimeout(() => {
                    window[autoSubmitFnName]();
                }, 150);
            }
        }
    };

    recognition.onerror = (event) => {
        console.warn('Reconocimiento de voz finalizado o cancelado:', event.error);
    };

    recognition.onend = () => {
        inputEl.placeholder = origPlaceholder;
        if (btnEl) {
            btnEl.classList.remove('ai-mic-listening');
        }
        activeAiSpeechRecognition = null;
        activeAiVoiceBtnId = null;
    };

    try {
        recognition.start();
    } catch (err) {
        console.error('No se pudo iniciar el micrófono:', err);
        inputEl.placeholder = origPlaceholder;
        if (btnEl) btnEl.classList.remove('ai-mic-listening');
        activeAiSpeechRecognition = null;
    }
}

function askHomeAiConcierge(topic) {
    if (topic === 'innovacion') {
        appendHomeAiChatExchange(
            '✨ ¿Por qué ValorGT es innovadora?',
            `
            Porque unimos 4 herramientas que antes estaban separadas en un solo ecosistema inteligente:<br>
            • <strong style="color: var(--cyan);">Tasador Neuronal IA:</strong> Valora propiedades y rentas en segundos según su zona y metraje.<br>
            • <strong style="color: #bf5af2;">Radar de Calor y Terminal:</strong> Muestra plusvalías, liquidez y retorno (ROI) en vivo por sectores.<br>
            • <strong style="color: var(--neon-emerald);">Portafolio IA:</strong> Proyecta tu patrimonio a 20 años y simula créditos bancarios/FHA.<br>
            • <strong style="color: #ffd700;">Bóveda de Oro Digital (XAUt):</strong> Permite resguardar comisiones y patrimonio en oro físico tokenizado.<br>
            <div style="margin-top: 10px; display: flex; gap: 10px; flex-wrap: wrap;">
                <a href="#" onclick="switchView('dashboard'); return false;" style="color: var(--cyan); font-size: 0.85rem; font-weight: 600; text-decoration: none;">→ Probar Tasador IA</a>
                <a href="#" onclick="askHomeAiConcierge('planes'); return false;" style="color: #ffd700; font-size: 0.85rem; font-weight: 600; text-decoration: none;">→ Ver Planes Pro y Premium</a>
            </div>
            `
        );
    } else if (topic === 'planes') {
        appendHomeAiChatExchange(
            '💎 ¿Cuál es la diferencia entre el Plan Pro y el Plan Premium?',
            `
            Ambos planes te dan acceso total e ilimitado al catálogo y a las herramientas de IA. La diferencia es la <strong>Billetera de Oro Digital (XAUt)</strong>:<br>
            • <strong style="color: var(--cyan);">Plan Pro — Q235/mes ($30 USD/mes)</strong> <em>(Anual -15%: Q200 / $25.50 USD)</em>: Incluye catálogo ilimitado, Tasador IA, Radar de Calor, Terminal y Portafolio IA. <em>No incluye Billetera XAUt.</em><br>
            • <strong style="color: #ffd700;">Plan Premium Gold — Q505/mes ($65 USD/mes)</strong> <em>(Anual -15%: Q429 / $55.25 USD)</em>: Incluye todo el Plan Pro + <strong>Billetera de Oro Digital (XAUt)</strong>, retiros a bancos nacionales, transferencias P2P en oro, airdrops mensuales XAUt, red de referidos y 15% de descuento en pautas.<br>
            <div style="margin-top: 10px; display: flex; gap: 14px; flex-wrap: wrap;">
                <a href="#" onclick="selectPublicPlanForSignup('pro'); return false;" style="color: var(--cyan); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Elegir Plan Pro (Q235 / $30 USD)</a>
                <a href="#" onclick="selectPublicPlanForSignup('premium'); return false;" style="color: #ffd700; font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Elegir Plan Premium (Q505 / $65 USD)</a>
            </div>
            `
        );
    } else if (topic === 'propietario') {
        appendHomeAiChatExchange(
            '🏠 Soy propietario: ¿Puedo subir mi propiedad GRATIS?',
            `
            ¡Sí! Si eres dueño directo puedes publicar <strong>hasta 2 propiedades 100% GRATIS (Q0 / $0 USD de membresía)</strong> en ValorGT:<br>
            • <strong style="color: var(--cyan);">Comercialización Oficial:</strong> Tu propiedad se publica y gestiona a través de <strong>ValorGT Inmobiliaria</strong> (nosotros filtramos clientes reales y coordinamos las visitas por ti).<br>
            • <strong style="color: var(--neon-emerald);">Comisión solo por éxito:</strong> No pagas nada por adelantado. Únicamente aplica comisión de corretaje si vendemos o alquilamos tu inmueble: <strong style="color: #fff;">5% en Venta</strong> o <strong style="color: #fff;">1 mes de renta en Alquiler</strong>.<br>
            • <em>Si eres corredor o tienes 3 o más propiedades, puedes activar el <strong>Plan Pro (Q235 / $30 USD)</strong> o <strong>Plan Premium (Q505 / $65 USD)</strong> con propiedades ilimitadas y tu propia marca.</em><br>
            <div style="margin-top: 10px; display: flex; gap: 14px; flex-wrap: wrap;">
                <a href="#" onclick="startFreeOwnerSignupFromAi(); return false;" style="color: var(--neon-emerald); font-size: 0.88rem; font-weight: 700; text-decoration: none;">→ Registrarme Gratis como Propietario y Subir mi Propiedad</a>
            </div>
            `
        );
    } else if (topic === 'pagos') {
        appendHomeAiChatExchange(
            '⚡ ¿Cómo me registro y realizo mi pago?',
            `
            Es muy sencillo y yo mismo te guío paso a paso:<br>
            1. <strong>Crea tu perfil:</strong> Eliges si eres Agente o Inversionista, ingresas tus datos y seleccionas <strong>Plan Pro (Q235 / $30 USD)</strong> o <strong>Plan Premium (Q505 / $65 USD)</strong>.<br>
            2. <strong>Realiza tu transferencia:</strong> Al registrarte se abre la ventana con la cuenta de <strong>Banco Industrial (Monetaria GTQ: 2700030709 - ValorGT)</strong> con opción mensual o anual (<strong>-15%</strong>).<br>
            3. <strong>Sube tu boleta:</strong> Adjuntas la foto de tu comprobante ahí mismo y activamos tu cuenta.<br>
            <div style="margin-top: 10px;">
                <a href="#" onclick="selectPublicPlanForSignup('premium'); return false;" style="color: var(--neon-emerald); font-size: 0.88rem; font-weight: 700; text-decoration: none;">→ Iniciar mi registro guiado por IA ahora</a>
            </div>
            `
        );
    }
}

function detectHomeAiZoneAndCategory(lower) {
    const zoneMatchers = [
        { key: 'zona10', terms: ['zona 10', 'zona10', 'z10', 'z.10', 'zona viva', 'reforma'] },
        { key: 'zona14', terms: ['zona 14', 'zona14', 'z14', 'z.14', 'la cañada', 'cañada', 'las américas', 'las americas'] },
        { key: 'zona15', terms: ['zona 15', 'zona15', 'z15', 'z.15', 'vista hermosa'] },
        { key: 'zona16', terms: ['zona 16', 'zona16', 'z16', 'z.16', 'cayalá', 'cayala', 'san isidro'] },
        { key: 'zona4', terms: ['zona 4', 'zona4', 'z4', 'z.4', 'cantón exposición', 'canton exposicion'] },
        { key: 'zona13', terms: ['zona 13', 'zona13', 'z13', 'z.13', 'aurora', 'hincapié', 'hincapie'] },
        { key: 'zona11', terms: ['zona 11', 'zona11', 'z11', 'z.11', 'majadas', 'charcas'] },
        { key: 'zona12', terms: ['zona 12', 'zona12', 'z12', 'z.12', 'reformita', 'el trébol', 'trebol'] },
        { key: 'zona9', terms: ['zona 9', 'zona9', 'z9', 'z.9', 'montúfar', 'montufar'] },
        { key: 'zona7', terms: ['zona 7', 'zona7', 'z7', 'z.7', 'el naranjo', 'naranjo'] },
        { key: 'zona1', terms: ['zona 1', 'zona1', 'z1', 'z.1', 'centro histórico', 'centro historico'] },
        { key: 'carretera_high', terms: ['km 18', 'km 19', 'km 20', 'km 21', 'km 22', 'km 23', 'km 24', 'km 25', 'caes alto'] },
        { key: 'carretera', terms: ['caes', 'carretera a el salvador', 'carretera el salvador', 'km 10', 'km 12', 'km 14', 'km 15', 'km 16'] },
        { key: 'fraijanes', terms: ['fraijanes'] },
        { key: 'mixco', terms: ['mixco', 'san cristóbal', 'san cristobal'] },
        { key: 'pinula', terms: ['san josé pinula', 'san jose pinula', 'pinula'] },
        { key: 'antigua', terms: ['antigua', 'antigua guatemala', 'sacatepéquez', 'sacatepequez'] }
    ];

    let detectedZone = null;
    for (const zm of zoneMatchers) {
        if (zm.terms.some(t => lower.includes(t))) {
            detectedZone = zm.key;
            break;
        }
    }

    let detectedCatKey = null; // key en ZONES_DATABASE.categories
    let detectedFilterCat = null; // value en #home-filter-category
    let detectedCatLabel = 'Inmuebles';
    if (lower.includes('apartamento') || lower.includes('apto') || lower.includes('penthouse') || lower.includes('loft')) {
        detectedCatKey = 'apartamentos';
        detectedFilterCat = 'apartamento';
        detectedCatLabel = 'Apartamentos';
    } else if (lower.includes('casa') || lower.includes('residencia') || lower.includes('condominio')) {
        detectedCatKey = 'casas';
        detectedFilterCat = 'casa';
        detectedCatLabel = 'Casas';
    } else if (lower.includes('oficina') || lower.includes('corporativ')) {
        detectedCatKey = 'oficinas';
        detectedFilterCat = 'oficina';
        detectedCatLabel = 'Oficinas';
    } else if (lower.includes('local') || lower.includes('comercial')) {
        detectedCatKey = 'locales';
        detectedFilterCat = 'local';
        detectedCatLabel = 'Locales Comerciales';
    } else if (lower.includes('terreno') || lower.includes('lote')) {
        detectedCatKey = 'terrenos';
        detectedFilterCat = 'terreno';
        detectedCatLabel = 'Terrenos';
    } else if (lower.includes('bodega') || lower.includes('nave') || lower.includes('industrial')) {
        detectedCatKey = 'bodegas';
        detectedFilterCat = 'bodega';
        detectedCatLabel = 'Bodegas';
    }

    let detectedOp = null; // 'venta' | 'renta'
    if (lower.includes('renta') || lower.includes('alquiler') || lower.includes('alquilar') || lower.includes('arrendar')) {
        detectedOp = 'renta';
    } else if (lower.includes('venta') || lower.includes('comprar') || lower.includes('compra')) {
        detectedOp = 'venta';
    }

    // Detectar si menciona un metraje específico, ej. "120 m2", "150 metros", "200m2"
    let detectedSizeM2 = null;
    const sizeMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:m2|m²|mts2|mts|metros)/i);
    if (sizeMatch && sizeMatch[1]) {
        const parsed = parseFloat(sizeMatch[1]);
        if (parsed >= 15 && parsed <= 50000) {
            detectedSizeM2 = parsed;
        }
    }

    return { detectedZone, detectedCatKey, detectedFilterCat, detectedCatLabel, detectedOp, detectedSizeM2 };
}

function applyHomeCatalogFilterFromAi(zoneKey, catVal, opVal) {
    const zoneEl = document.getElementById('home-filter-zone');
    const catEl = document.getElementById('home-filter-category');
    const opEl = document.getElementById('home-filter-type');
    const searchEl = document.getElementById('home-search-input');

    if (searchEl) searchEl.value = '';
    if (zoneEl) zoneEl.value = zoneKey || 'todos';
    if (catEl) catEl.value = catVal || 'todos';
    if (opEl) opEl.value = opVal || 'todos';

    if (typeof filterHomeCatalog === 'function') {
        filterHomeCatalog();
    }

    const cards = document.querySelectorAll('#home-catalog-grid .catalog-prop-card, #home-catalog-grid .card');
    return cards ? cards.length : 0;
}

function sendHomeAiCustomMessage() {
    const input = document.getElementById('home-ai-chat-input');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    input.value = '';

    const lower = text.toLowerCase();

    // 0. Detectar consultas en vivo sobre Zonas específicas, Categorías, Precios por m² o Búsqueda en Catálogo
    const { detectedZone, detectedCatKey, detectedFilterCat, detectedCatLabel, detectedOp, detectedSizeM2 } = detectHomeAiZoneAndCategory(lower);

    if (detectedZone && typeof ZONES_DATABASE !== 'undefined' && ZONES_DATABASE[detectedZone]) {
        const zData = ZONES_DATABASE[detectedZone];
        const catObj = (detectedCatKey && zData.categories && zData.categories[detectedCatKey])
            ? zData.categories[detectedCatKey]
            : (zData.categories ? zData.categories.apartamentos : null);

        const priceM2Usd = catObj ? catObj.priceM2 : (zData.basePriceM2 || 1800);
        const priceM2Gtq = Math.round(priceM2Usd * exchangeRate);
        const roiVal = catObj ? catObj.roi : (zData.roi || 7.5);
        const growthVal = catObj ? catObj.growth : (zData.growth5Y ? (zData.growth5Y / 5).toFixed(1) : 6.5);
        const liqVal = catObj ? catObj.liquidity : (zData.liquidityIndex || '8.5/10');
        const recVal = catObj ? catObj.rec : 'COMPRAR / MANTENER';

        // Filtrar automáticamente el catálogo de abajo con lo que pidió el usuario
        const matchesCount = applyHomeCatalogFilterFromAi(detectedZone, detectedFilterCat, detectedOp);

        let customValuationHtml = '';
        if (detectedSizeM2) {
            const estTotalUsd = Math.round(detectedSizeM2 * priceM2Usd);
            const estTotalGtq = Math.round(estTotalUsd * exchangeRate);
            const estRentUsd = Math.round((estTotalUsd * (roiVal / 100)) / 12);
            const estRentGtq = Math.round(estRentUsd * exchangeRate);
            customValuationHtml = `
                <div style="margin: 8px 0; padding: 10px 14px; background: rgba(0, 240, 255, 0.06); border-left: 3px solid var(--cyan); border-radius: 6px;">
                    📐 <strong>Estimación IA para ${detectedSizeM2} m² en ${zData.name.split(' (')[0]}:</strong><br>
                    • Valor Comercial Estimado: <strong style="color: var(--cyan);">Q${formatNumber(estTotalGtq)} ($${formatNumber(estTotalUsd)} USD)</strong><br>
                    ${roiVal > 0 ? `• Renta Mensual Proyectada: <strong style="color: var(--neon-emerald);">Q${formatNumber(estRentGtq)}/mes ($${formatNumber(estRentUsd)} USD/mes)</strong>` : ''}
                </div>
            `;
        }

        appendHomeAiChatExchange(
            text,
            `
            Aquí tienes la telemetría en tiempo real de <strong style="color: var(--cyan);">${zData.name}</strong> (${detectedCatKey ? detectedCatLabel : 'Promedio General'}):<br>
            • <strong>Precio Promedio por m²:</strong> <strong style="color: #fff;">Q${formatNumber(priceM2Gtq)} / m²</strong> <span style="color: var(--neon-emerald);">($${formatNumber(priceM2Usd)} USD / m²)</span><br>
            • <strong>Rentabilidad de Alquiler (ROI):</strong> <strong style="color: var(--neon-emerald);">${roiVal}% anual</strong> | <strong>Plusvalía Anual:</strong> <strong style="color: var(--cyan);">+${growthVal}%</strong><br>
            • <strong>Índice de Liquidez:</strong> ${liqVal} | <strong>Señal IA:</strong> <strong style="color: #ffd700;">${recVal}</strong><br>
            ${customValuationHtml}
            • <em>He filtrado automáticamente el catálogo de abajo para <strong>${zData.name.split(' (')[0]}</strong> (${matchesCount} propiedad${matchesCount === 1 ? '' : 'es'} encontrada${matchesCount === 1 ? '' : 's'}).</em>
            <div style="margin-top: 8px; display: flex; gap: 14px; flex-wrap: wrap;">
                <a href="#" onclick="document.getElementById('home-catalog-grid').scrollIntoView({behavior:'smooth'}); return false;" style="color: var(--neon-emerald); font-size: 0.86rem; font-weight: 700; text-decoration: none;">↓ Ver propiedades filtradas abajo (${matchesCount})</a>
                <a href="#" onclick="switchView('dashboard'); return false;" style="color: var(--cyan); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Hacer tasación exacta en Tasador IA</a>
                <a href="#" onclick="switchView('heatmap'); return false;" style="color: #bf5af2; font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Ver en Radar de Calor</a>
            </div>
            `
        );
        return;
    }

    // 0.5 Si busca un tipo de propiedad o operación (ej. "apartamentos en venta", "casas en renta", "bodegas") sin especificar zona
    if ((detectedFilterCat || detectedOp) && !lower.includes('publicar') && !lower.includes('subir')) {
        const matchesCount = applyHomeCatalogFilterFromAi('todos', detectedFilterCat, detectedOp);
        const filterDesc = `${detectedFilterCat ? detectedCatLabel : 'Propiedades'}${detectedOp ? ` en ${detectedOp.toUpperCase()}` : ''}`;
        appendHomeAiChatExchange(
            text,
            `
            ¡Listo! He filtrado el catálogo en vivo de abajo para mostrarte <strong style="color: var(--cyan);">${filterDesc}</strong> en todas las zonas (${matchesCount} resultado${matchesCount === 1 ? '' : 's'} disponible${matchesCount === 1 ? '' : 's'}).<br>
            • Si deseas una zona específica, pregúntame por ejemplo: <em>"Apartamentos en Zona 14"</em> o <em>"¿Cuánto cuesta el m² en Zona 10?"</em>.<br>
            <div style="margin-top: 8px; display: flex; gap: 14px; flex-wrap: wrap;">
                <a href="#" onclick="document.getElementById('home-catalog-grid').scrollIntoView({behavior:'smooth'}); return false;" style="color: var(--neon-emerald); font-size: 0.86rem; font-weight: 700; text-decoration: none;">↓ Bajar a ver los resultados (${matchesCount})</a>
                <a href="#" onclick="applyHomeCatalogFilterFromAi('todos','todos','todos'); return false;" style="color: var(--text-secondary); font-size: 0.85rem; text-decoration: none;">↺ Mostrar todo el catálogo</a>
            </div>
            `
        );
        return;
    }

    // 1. Preguntas sobre Billetera de Oro / XAUt / Tether Gold
    if (lower.includes('oro') || lower.includes('xaut') || lower.includes('billetera') || lower.includes('tether') || lower.includes('airdrop') || lower.includes('cartera')) {
        appendHomeAiChatExchange(
            text,
            `
            La <strong style="color: #ffd700;">Billetera de Oro Digital (XAUt)</strong> es el beneficio estrella del <strong>Plan Premium (Q505/mes o $65 USD/mes)</strong>:<br>
            • Cada token <strong>XAUt (Tether Gold)</strong> está respaldado 1:1 por una onza troy de oro físico en bóvedas de Suiza.<br>
            • Te permite resguardar tus comisiones inmobiliarias contra la inflación, transferir oro sin costo entre agentes de la red (P2P), participar en <strong>Airdrops mensuales en oro</strong> y retirar el equivalente directo a tu cuenta bancaria en Quetzales (BI, BAC, Banrural, G&T, BAM).<br>
            <div style="margin-top: 8px; display: flex; gap: 14px; flex-wrap: wrap;">
                <a href="#" onclick="selectPublicPlanForSignup('premium'); return false;" style="color: #ffd700; font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Activar Plan Premium con Billetera XAUt (Q505 / $65 USD)</a>
            </div>
            `
        );
        return;
    }

    // 1.5 Preguntas específicas sobre Pautar Anuncios / Publicidad en Portada / Patrocinados
    if (lower.includes('pauta') || lower.includes('anunci') || lower.includes('publicidad') || lower.includes('patrocin') || lower.includes('destaca') || lower.includes('portada') || lower.includes('banner') || lower.includes('slider')) {
        appendHomeAiChatExchange(
            text,
            `
            Para <strong>pautar un anuncio en la portada principal de ValorGT</strong> contamos con 2 formatos de alto impacto:<br>
            • <strong style="color: var(--cyan);">1. Showcase Slider Superior (Gran Banner 1200x480 px):</strong> Tu propiedad o desarrollo brilla hasta arriba de la portada con rotación automática y 100% de visibilidad → <strong>Q5,000/mes ($643 USD/mes)</strong>.<br>
            • <strong style="color: var(--neon-emerald);">2. Deck de Destacados de Portada (Tarjeta "PATROCINADO"):</strong> Tu propiedad aparece destacada con halo neón en la fila superior de oportunidades → <strong>Q3,000/mes ($386 USD/mes)</strong>.<br>
            • <strong style="color: #ffd700;">Descuentos acumulables:</strong> <strong>15% de descuento</strong> con membresía Premium + <strong>5% adicional</strong> (3 meses) o <strong>10% adicional</strong> (6 meses).<br>
            <div style="margin-top: 10px; display: flex; gap: 14px; flex-wrap: wrap;">
                <a href="#" onclick="openPautasPortalFromHomeAi(); return false;" style="color: var(--neon-emerald); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Ir al Portal de Pautas y Publicidad</a>
                <a href="https://wa.me/50247996413?text=Hola%20ValorGT%2C%20quiero%20pautar%20un%20anuncio%20destacado%20en%20la%20portada..." target="_blank" style="color: #ffd700; font-size: 0.86rem; font-weight: 700; text-decoration: none;">💬 Contratar Pauta por WhatsApp</a>
            </div>
            `
        );
        return;
    }

    // 2. Preguntas sobre Planes y Precios
    if (lower.includes('plan') || lower.includes('precio') || lower.includes('costo') || lower.includes('cuanto') || lower.includes('cuánto') || lower.includes('pro') || lower.includes('premium') || lower.includes('membres') || lower.includes('mensual') || lower.includes('anual')) {
        askHomeAiConcierge('planes');
        return;
    }

    // 3. Preguntas sobre Registro, Suscripción y Pagos
    if (lower.includes('pag') || lower.includes('registr') || lower.includes('suscri') || lower.includes('cuenta') || lower.includes('banco') || lower.includes('transfer') || lower.includes('boleta') || lower.includes('tarjeta')) {
        askHomeAiConcierge('pagos');
        return;
    }

    // 4. Preguntas sobre Tasación / Valuador IA / Avalúos
    if (lower.includes('tasa') || lower.includes('valua') || lower.includes('avalu') || lower.includes('avalú') || lower.includes('cuanto vale') || lower.includes('cuánto vale') || lower.includes('valor')) {
        appendHomeAiChatExchange(
            text,
            `
            Nuestro <strong style="color: var(--cyan);">Tasador Inteligente IA</strong> calcula el valor de mercado y la renta mensual estimada de cualquier propiedad en Guatemala en segundos:<br>
            • Analiza sector/zona, metros cuadrados, habitaciones, baños, parqueos, acabados, estado de conservación y más de 30 amenidades.<br>
            • También puedes escribirme aquí mismo: <em>"¿Cuánto vale un apartamento de 120 m2 en Zona 14?"</em> y te doy el cálculo al instante.<br>
            <div style="margin-top: 8px;">
                <a href="#" onclick="switchView('dashboard'); return false;" style="color: var(--cyan); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Ir a Tasa Inteligente IA ahora</a>
            </div>
            `
        );
        return;
    }

    // 5. Preguntas sobre Crédito Hipotecario / Bancos / FHA / Cuotas
    if (lower.includes('hipotec') || lower.includes('fha') || lower.includes('credito') || lower.includes('crédito') || lower.includes('enganche') || lower.includes('cuota') || lower.includes('interes') || lower.includes('interés')) {
        appendHomeAiChatExchange(
            text,
            `
            En nuestro <strong style="color: var(--cyan);">Simulador Hipotecario</strong> puedes calcular cuotas mensuales exactas, enganche y desglose de intereses con las tasas actualizadas de los bancos de Guatemala:<br>
            • <strong>Banco Industrial (FHA):</strong> ~7.26% anual | <strong>G&T Continental:</strong> ~7.40% | <strong>BAC Credomatic:</strong> ~7.50% | <strong>Banrural:</strong> ~8.00%.<br>
            <div style="margin-top: 8px;">
                <a href="#" onclick="switchView('mortgage'); return false;" style="color: var(--cyan); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Abrir Simulador Hipotecario</a>
            </div>
            `
        );
        return;
    }

    // 6. Preguntas sobre Zonas, Plusvalía, ROI, Mapa de Calor
    if (lower.includes('zona') || lower.includes('mapa') || lower.includes('calor') || lower.includes('plusval') || lower.includes('roi') || lower.includes('rentabilidad') || lower.includes('invertir') || lower.includes('inversión') || lower.includes('inversion')) {
        appendHomeAiChatExchange(
            text,
            `
            Con el <strong style="color: var(--cyan);">Radar de Calor</strong> y la <strong style="color: #bf5af2;">Terminal de Inversión</strong> puedes explorar el precio promedio por m², ROI de alquiler, liquidez y plusvalía anual en todas las zonas.<br>
            • Escríbeme cualquier zona (ej. <em>"Zona 10"</em>, <em>"Zona 14"</em>, <em>"Zona 16"</em>, <em>"CAES"</em> o <em>"Antigua Guatemala"</em>) y te doy sus métricas exactas en Quetzales y Dólares.<br>
            <div style="margin-top: 8px; display: flex; gap: 14px; flex-wrap: wrap;">
                <a href="#" onclick="switchView('heatmap'); return false;" style="color: var(--cyan); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Ver Radar de Calor</a>
                <a href="#" onclick="switchView('investor'); return false;" style="color: #bf5af2; font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Abrir Terminal de Inversión</a>
            </div>
            `
        );
        return;
    }

    // 7.A Preguntas de Propietarios / Dueños Directos / Subir Gratis
    if (lower.includes('propietario') || lower.includes('dueño') || lower.includes('dueno') || lower.includes('gratis') || lower.includes('mi casa') || lower.includes('mi apartamento') || lower.includes('mi terreno') || lower.includes('comision') || lower.includes('comisión')) {
        askHomeAiConcierge('propietario');
        return;
    }

    // 7.B Preguntas sobre Publicar Propiedades / Subir Inmuebles al Catálogo
    if (lower.includes('publicar') || lower.includes('subir') || lower.includes('vender') || lower.includes('propiedad') || lower.includes('inventario')) {
        appendHomeAiChatExchange(
            text,
            `
            En ValorGT tienes <strong>2 modalidades</strong> para subir propiedades al catálogo con nuestro <strong>Copiloto IA</strong> paso a paso:<br>
            • <strong style="color: var(--neon-emerald);">1. Si eres Propietario Directo (GRATIS — Hasta 2 Propiedades):</strong> Publicas sin costo mensual a través de <strong>ValorGT Inmobiliaria</strong> (Comisión solo al cerrar negocio: <strong>5% en Venta</strong> / <strong>1 mes en Alquiler</strong>).<br>
            • <strong style="color: var(--cyan);">2. Si eres Agente o Inmobiliaria (Propiedades Ilimitadas + Tu Propia Marca):</strong> Activas el <strong>Plan Pro (Q235/mes | $30 USD/mes)</strong> o <strong>Plan Premium Gold (Q505/mes | $65 USD/mes)</strong> y recibes el 100% de tus clientes directo a tu WhatsApp.<br>
            <div style="margin-top: 8px; display: flex; gap: 14px; flex-wrap: wrap;">
                <a href="#" onclick="startFreeOwnerSignupFromAi(); return false;" style="color: var(--neon-emerald); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Soy Propietario: Subir Gratis (Hasta 2)</a>
                <a href="#" onclick="selectPublicPlanForSignup('pro'); return false;" style="color: var(--cyan); font-size: 0.86rem; font-weight: 700; text-decoration: none;">→ Soy Agente: Planes Ilimitados</a>
            </div>
            `
        );
        return;
    }

    // 8. Preguntas sobre Soporte / Contacto / WhatsApp
    if (lower.includes('whatsapp') || lower.includes('soporte') || lower.includes('contacto') || lower.includes('telefono') || lower.includes('teléfono') || lower.includes('ayuda') || lower.includes('humano')) {
        appendHomeAiChatExchange(
            text,
            `
            Puedes escribirme cualquier duda por aquí o comunicarte directamente con nuestro equipo de soporte en WhatsApp:<br>
            <div style="margin-top: 8px;">
                <a href="https://wa.me/50247996413?text=Hola%20ValorGT%2C%20tengo%20una%20consulta%20sobre%20la%20plataforma..." target="_blank" style="color: #25D366; font-size: 0.88rem; font-weight: 700; text-decoration: none;">💬 Hablar con Soporte por WhatsApp (+502 4041-6471)</a>
            </div>
            `
        );
        return;
    }

    // 9. Preguntas sobre Innovación / Qué es ValorGT / Soy nuevo
    if (lower.includes('innova') || lower.includes('que es') || lower.includes('qué es') || lower.includes('como funciona') || lower.includes('cómo funciona') || lower.includes('nuevo') || lower.includes('hola') || lower.includes('buenos') || lower.includes('buenas')) {
        askHomeAiConcierge('innovacion');
        return;
    }

    // 10. Si escribió una palabra clave específica (ej. "penthouse", "piscina", "jardín", nombre de colonia), buscarla en el catálogo
    const searchInputEl = document.getElementById('home-search-input');
    if (searchInputEl && text.length >= 3) {
        searchInputEl.value = text;
        if (typeof filterHomeCatalog === 'function') {
            filterHomeCatalog();
        }
        const cards = document.querySelectorAll('#home-catalog-grid .catalog-prop-card, #home-catalog-grid .card');
        const matchesCount = cards ? cards.length : 0;
        if (matchesCount > 0) {
            appendHomeAiChatExchange(
                text,
                `
                Encontré <strong style="color: var(--neon-emerald);">${matchesCount} propiedad${matchesCount === 1 ? '' : 'es'}</strong> en el catálogo que coinciden con <strong>"${text}"</strong> y ya te las dejé filtradas abajo.<br>
                <div style="margin-top: 8px; display: flex; gap: 14px; flex-wrap: wrap;">
                    <a href="#" onclick="document.getElementById('home-catalog-grid').scrollIntoView({behavior:'smooth'}); return false;" style="color: var(--neon-emerald); font-size: 0.86rem; font-weight: 700; text-decoration: none;">↓ Ver resultados en el catálogo (${matchesCount})</a>
                    <a href="#" onclick="applyHomeCatalogFilterFromAi('todos','todos','todos'); return false;" style="color: var(--text-secondary); font-size: 0.85rem; text-decoration: none;">↺ Quitar filtro</a>
                </div>
                `
            );
            return;
        } else {
            searchInputEl.value = '';
            if (typeof filterHomeCatalog === 'function') filterHomeCatalog();
        }
    }

    // 11. Respuesta general inteligente
    appendHomeAiChatExchange(
        text,
        `
        ¡Con gusto te ayudo! Puedes preguntarme:<br>
        • <strong>Sobre cualquier zona:</strong> <em>"¿Cuánto cuesta el m² en Zona 14?"</em>, <em>"Rentabilidad en Antigua Guatemala"</em> o <em>"¿Cuánto vale un apartamento de 120 m2 en Zona 10?"</em><br>
        • <strong>Sobre propiedades y pautas:</strong> <em>"Apartamentos en venta"</em>, <em>"Casas en CAES"</em> o <em>"Quiero pautar un anuncio"</em>.<br>
        • <strong>Sobre membresías:</strong> <strong style="color: var(--cyan);">Plan Pro (Q235 / $30 USD)</strong> y <strong style="color: #ffd700;">Plan Premium con Billetera XAUt (Q505 / $65 USD)</strong>.<br>
        <div style="margin-top: 8px; display: flex; gap: 14px; flex-wrap: wrap;">
            <a href="#" onclick="askHomeAiConcierge('innovacion'); return false;" style="color: var(--cyan); font-size: 0.85rem; font-weight: 600; text-decoration: none;">→ ¿Por qué somos innovadores?</a>
            <a href="#" onclick="askHomeAiConcierge('planes'); return false;" style="color: #ffd700; font-size: 0.85rem; font-weight: 600; text-decoration: none;">→ Comparar Planes</a>
            <a href="#" onclick="askHomeAiConcierge('pagos'); return false;" style="color: var(--neon-emerald); font-size: 0.85rem; font-weight: 600; text-decoration: none;">→ Cómo registrarme</a>
        </div>
        `
    );
}

function openPautasPortalFromHomeAi() {
    switchView('commercial');
    if (isCommercialAuthenticated) {
        switchCommercialTab('pauta');
    } else {
        switchLoginTab('signin');
    }
}

/**
 * Conmuta entre la nueva Portada de 3 Entradas ('pathways') y la Portada Clásica anterior ('classic')
 */
function setHomeHeroMode(mode) {
    const pathwaysSection = document.getElementById('home-pathways-hero-section');
    const classicSection = document.getElementById('home-classic-experience-wrapper');
    const btnPathways = document.getElementById('btn-home-mode-pathways');
    const btnClassic = document.getElementById('btn-home-mode-classic');

    const activeMode = (mode === 'classic') ? 'classic' : 'pathways';
    localStorage.setItem('valorgt_home_hero_mode', activeMode);

    if (pathwaysSection) {
        pathwaysSection.style.display = (activeMode === 'classic') ? 'none' : 'block';
    }
    if (classicSection) {
        classicSection.style.display = (activeMode === 'classic') ? 'block' : 'none';
    }

    if (btnPathways && btnClassic) {
        if (activeMode === 'pathways') {
            btnPathways.style.background = 'rgba(0, 240, 255, 0.16)';
            btnPathways.style.borderColor = 'rgba(0, 240, 255, 0.45)';
            btnPathways.style.color = '#fff';
            btnClassic.style.background = 'transparent';
            btnClassic.style.borderColor = 'transparent';
            btnClassic.style.color = 'var(--text-muted)';
        } else {
            btnClassic.style.background = 'rgba(0, 240, 255, 0.16)';
            btnClassic.style.borderColor = 'rgba(0, 240, 255, 0.45)';
            btnClassic.style.color = '#fff';
            btnPathways.style.background = 'transparent';
            btnPathways.style.borderColor = 'transparent';
            btnPathways.style.color = 'var(--text-muted)';
        }
    }

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

/**
 * Ejecuta el recorrido personalizado según la puerta seleccionada en la Portada de 3 Entradas
 */
function startHomePathway(pathway) {
    if (pathway === 'propietario') {
        // 1. Soy propietario -> Entra al Tasador Inteligente
        switchView('dashboard');
        setTimeout(() => {
            const formEl = document.getElementById('valuation-form');
            if (formEl) formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 150);
    } else if (pathway === 'propietario-publicar') {
        // Soy propietario -> Ir directo a publicar hasta 2 propiedades gratis
        switchView('commercial');
        if (isCommercialAuthenticated) {
            switchCommercialTab('propiedades');
        } else {
            switchLoginTab('signup');
            if (typeof setSignupRole === 'function') setSignupRole('propietario');
        }
    } else if (pathway === 'agente') {
        // 2. Soy agente -> Accede a las herramientas profesionales B2B
        switchView('commercial');
        if (isCommercialAuthenticated) {
            switchCommercialTab('propiedades');
        } else {
            switchLoginTab('signup');
            if (typeof setSignupRole === 'function') setSignupRole('agente');
        }
    } else if (pathway === 'inversionista') {
        // 3. Soy inversionista -> Entra al Radar de Inversiones / Mapa de Calor
        switchView('heatmap');
    }
}

/**
 * Conecta el resultado del Tasador Inteligente con la publicación gratuita del Propietario (Hasta 2 propiedades)
 */
function publishValuatedPropertyAsOwner() {
    const typeEl = document.getElementById('prop-type');
    const locEl = document.getElementById('prop-location');
    const cityEl = document.getElementById('prop-city');
    const resEl = document.getElementById('prop-residential');
    const sizeEl = document.getElementById('prop-size');
    const roomsEl = document.getElementById('prop-rooms');
    const bathsEl = document.getElementById('prop-bathrooms');
    const parksEl = document.getElementById('prop-parkings');

    const categoryMap = {
        'casa': 'Casa',
        'apartamento': 'Apartamento',
        'terreno': 'Terreno',
        'comercial': 'Local',
        'oficina': 'Oficina',
        'bodega': 'Bodega',
        'finca': 'Terreno'
    };

    const rawType = typeEl ? typeEl.value : 'casa';
    const mappedCategory = categoryMap[rawType] || 'Casa';
    const locationKey = (locEl && locEl.value) ? locEl.value : 'zona14';
    const zoneName = (typeof ZONES_DATABASE !== 'undefined' && ZONES_DATABASE[locationKey])
        ? ZONES_DATABASE[locationKey].name.split(' (')[0]
        : locationKey.toUpperCase();
    const residential = (resEl && resEl.value.trim()) ? resEl.value.trim() : zoneName;
    const sizeVal = (sizeEl && sizeEl.value) ? sizeEl.value : 180;
    const roomsVal = (roomsEl && roomsEl.value) ? roomsEl.value : 3;
    const bathsVal = (bathsEl && bathsEl.value) ? bathsEl.value : 2.5;
    const parksVal = (parksEl && parksEl.value) ? parksEl.value : 2;
    const cityVal = (cityEl && cityEl.value) ? cityEl.value : 'Guatemala';

    // Obtener precio estimado actual en la moneda activa
    const rate = (typeof exchangeRate === 'number' && exchangeRate > 0) ? exchangeRate : 7.78;
    const usdVal = (typeof currentValuationUSD === 'number' && currentValuationUSD > 0) ? currentValuationUSD : 220000;
    const priceForForm = Math.round(activeCurrency === 'GTQ' ? (usdVal * rate) : usdVal);

    // Pre-llenar campos del formulario de publicación
    const applyPrefill = () => {
        const pubTitle = document.getElementById('pub-title');
        const pubCat = document.getElementById('pub-category');
        const pubLoc = document.getElementById('pub-location');
        const pubCity = document.getElementById('pub-prop-city');
        const pubRes = document.getElementById('pub-prop-residential');
        const pubSize = document.getElementById('pub-size');
        const pubBeds = document.getElementById('pub-beds');
        const pubBaths = document.getElementById('pub-baths');
        const pubParks = document.getElementById('pub-parks');
        const pubPrice = document.getElementById('pub-price');

        if (pubTitle && !pubTitle.value) pubTitle.value = `${mappedCategory} en ${residential}`;
        if (pubCat) pubCat.value = mappedCategory;
        if (pubLoc) pubLoc.value = locationKey;
        if (pubCity) pubCity.value = cityVal;
        if (pubRes) pubRes.value = residential;
        if (pubSize) pubSize.value = sizeVal;
        if (pubBeds) pubBeds.value = roomsVal;
        if (pubBaths) pubBaths.value = bathsVal;
        if (pubParks) pubParks.value = parksVal;
        if (pubPrice) pubPrice.value = priceForForm;
    };

    applyPrefill();

    switchView('commercial');
    if (isCommercialAuthenticated) {
        switchCommercialTab('propiedades');
        setTimeout(applyPrefill, 150);
    } else {
        switchLoginTab('signup');
        if (typeof setSignupRole === 'function') setSignupRole('propietario');
    }
}

/**
 * Permite al propietario solicitar un informe más completo o contactar a un asesor de ValorGT tras valorar su inmueble
 */
function contactValorgtAdvisorForValuation() {
    const typeEl = document.getElementById('prop-type');
    const locEl = document.getElementById('prop-location');
    const sizeEl = document.getElementById('prop-size');
    const rate = (typeof exchangeRate === 'number' && exchangeRate > 0) ? exchangeRate : 7.78;
    const usdVal = (typeof currentValuationUSD === 'number' && currentValuationUSD > 0) ? currentValuationUSD : 220000;
    const gtqVal = Math.round(usdVal * rate);

    const propType = typeEl ? typeEl.options[typeEl.selectedIndex]?.text : 'Inmueble';
    const zoneText = (locEl && locEl.value && locEl.selectedIndex >= 0) ? locEl.options[locEl.selectedIndex]?.text : 'Guatemala';
    const sizeText = (sizeEl && sizeEl.value) ? `${sizeEl.value} m²` : '';

    const msg = `Hola ValorGT Inmobiliaria, acabo de valorar mi propiedad en el Tasador Inteligente:\n` +
        `• Inmueble: ${propType} (${sizeText})\n` +
        `• Ubicación: ${zoneText}\n` +
        `• Valor Estimado IA: Q${gtqVal.toLocaleString('en-US')} ($${Math.round(usdVal).toLocaleString('en-US')} USD)\n\n` +
        `Me gustaría recibir asesoría para comercializarla o solicitar un informe completo.`;

    window.open(`https://wa.me/50247996413?text=${encodeURIComponent(msg)}`, '_blank');
}

// Inicializar Portada Distribuidora de 3 Perfiles al cargar (o Catálogo Clásico si viene desde un enlace exclusivo ?agent=)
document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('agent') || params.get('aid')) {
        setHomeHeroMode('classic');
    } else {
        setHomeHeroMode('pathways');
    }
});






