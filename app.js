
const $ = (id) => document.getElementById(id);

// HISTÓRICO DE ATIVIDADES

function registrar(mensagem) {
    const log = $("activityLog");

    if (!log) return;

    const item = document.createElement("p");

    item.textContent =
        `[${new Date().toLocaleTimeString("pt-BR")}] ${mensagem}`;

    log.prepend(item);

    const previa = $("logPreview");
    if (previa) previa.textContent = item.textContent;
}

// 1. VERIFICAR CONEXÃO

// navigator.onLine só informa se o dispositivo está conectado a uma rede.
// Esta chamada adicional confirma se a internet está realmente acessível.
const ENDPOINT_CONECTIVIDADE = "https://www.gstatic.com/generate_204";
let verificacaoConexao = 0;

function atualizarIndicadorConexao(online) {
    $("connectionStatus").textContent =
        online ? "Internet acessível" : "Sem acesso à internet";

    $("connectionBadge").textContent =
        online ? "ONLINE" : "OFFLINE";

    $("connectionBadge").className =
        online ? "badge online" : "badge offline";

    $("offlineResult").textContent = online
        ? "A internet está acessível."
        : "Sem acesso à internet. O cache poderá fornecer os arquivos armazenados.";
}

async function verificarConexao() {
    const idVerificacao = ++verificacaoConexao;

    $("connectionStatus").textContent = "Verificando acesso à internet...";
    $("connectionBadge").textContent = "TESTANDO";
    $("connectionBadge").className = "badge";
    $("offlineResult").textContent = "Testando conexão com a internet...";

    if (!navigator.onLine) {
        if (idVerificacao === verificacaoConexao) {
            atualizarIndicadorConexao(false);
        }
        return false;
    }

    const controlador = new AbortController();
    const tempoLimite = setTimeout(() => controlador.abort(), 5000);

    try {
        const resposta = await fetch(
            ENDPOINT_CONECTIVIDADE + "?t=" + Date.now(),
            {
                method: "GET",
                mode: "no-cors",
                cache: "no-store",
                signal: controlador.signal
            }
        );

        // Respostas opacas são normais para uma consulta no-cors.
        // O Service Worker pode devolver uma resposta local 503 quando offline.
        const online = resposta.type === "opaque" || resposta.ok;

        if (idVerificacao === verificacaoConexao) {
            atualizarIndicadorConexao(online);
        }

        return online;
    } catch (erro) {
        if (idVerificacao === verificacaoConexao) {
            atualizarIndicadorConexao(false);
        }
        return false;
    } finally {
        clearTimeout(tempoLimite);
    }
}

window.addEventListener("online", async () => {
    const online = await verificarConexao();
    registrar(online
        ? "Acesso à internet restabelecido."
        : "Rede conectada, mas a internet continua inacessível.");
});

window.addEventListener("offline", () => {
    atualizarIndicadorConexao(false);
    registrar("Conexão de rede perdida.");
});

$("checkConnection").addEventListener("click", async () => {
    const online = await verificarConexao();
    registrar(online
        ? "Verificação concluída: internet acessível."
        : "Verificação concluída: sem acesso à internet.");
});
// 2. SERVICE WORKER

let registroSW = null;


async function verificarSW() {
    if (!("serviceWorker" in navigator)) {
        $("swStatus").textContent = "Não suportado";
        return;
    }

    try {
        const registros = await navigator.serviceWorker.getRegistrations();

        const escopoApp = new URL("./", window.location.href).href;

        registroSW = registros.find(registro =>
            registro.scope === escopoApp
        ) || null;

        $("swStatus").textContent = registroSW
            ? "Service Worker registrado"
            : "Não registrado";

    } catch (erro) {
        $("swStatus").textContent = "Erro ao verificar";
        registrar("Erro no Service Worker: " + erro.message);
    }
}


async function registrarSW() {
    if (!("serviceWorker" in navigator)) {
        $("swStatus").textContent = "Não suportado";
        return null;
    }

    if (!window.isSecureContext) {
        $("swStatus").textContent = "Requer HTTPS ou localhost";
        registrar("Service Worker exige HTTPS ou localhost.");
        return null;
    }

    try {
        registroSW = await navigator.serviceWorker.register("./service-worker.js");
        await verificarSW();
        return registroSW;
    } catch (erro) {
        $("swStatus").textContent = "Falha no registro";
        registrar("Não foi possível registrar o Service Worker: " + erro.message);
        return null;
    }
}

$("checkSW").addEventListener("click", async () => {
    await verificarSW();
    registrar("Status do Service Worker verificado.");
});

$("updateSW").addEventListener("click", async () => {
    try {
        if (!registroSW) {
            await verificarSW();
        }

        if (!registroSW) {
            registrar("Service Worker não encontrado.");
            return;
        }

        await registroSW.update();

        registrar("Verificação de atualização solicitada.");

    } catch (erro) {
        registrar("Erro ao verificar atualização: " + erro.message);
    }
});

// 3. CACHE STORAGE

async function verificarCache() {
    try {
        const nomes = await caches.keys();

        $("cacheStatus").textContent = nomes.length
            ? nomes.join(", ")
            : "Nenhum cache encontrado";

    } catch (erro) {
        $("cacheStatus").textContent = "Erro ao consultar cache";
        registrar("Erro no Cache Storage: " + erro.message);
    }
}

$("checkCache").addEventListener("click", async () => {
    await verificarCache();
    registrar("Cache Storage consultado.");
});

$("clearCache").addEventListener("click", async () => {
    try {
        const nomes = await caches.keys();

        await Promise.all(
            nomes.map(nome => caches.delete(nome))
        );

        await verificarCache();

        registrar("Todos os caches deste site foram removidos.");

    } catch (erro) {
        registrar("Erro ao limpar cache: " + erro.message);
    }
});

// 4. NOTIFICAÇÕES

async function solicitarPermissao() {
    if (!("Notification" in window)) {
        registrar("Notificações não suportadas.");
        return false;
    }

    try {
        const permissao = await Notification.requestPermission();

        $("notificationStatus").textContent = permissao;

        registrar("Permissão de notificação: " + permissao);

        return permissao === "granted";

    } catch (erro) {
        registrar("Erro ao solicitar permissão: " + erro.message);
        return false;
    }
}

$("requestPermission").addEventListener(
    "click",
    solicitarPermissao
);

// TESTAR NOTIFICAÇÃO

$("testNotification").addEventListener("click", async () => {
    try {
        if (!("Notification" in window)) {
            registrar("Notificações não são suportadas.");
            return;
        }

        if (Notification.permission !== "granted") {
            const permitido = await solicitarPermissao();

            if (!permitido) {
                registrar("Permissão de notificação não concedida.");
                return;
            }
        }

        let registration = registroSW || await navigator.serviceWorker.ready;
        if (!registration.active) {
            registration = await navigator.serviceWorker.ready;
        }
        if (!registration.active) {
            throw new Error("O Service Worker ainda está sendo ativado. Tente novamente em alguns segundos.");
        }

        // Identificador único para cada notificação
        const identificador = "teste-pwa-" + Date.now();

        await registration.showNotification("PWA Lab", {
            body: "Sua notificação está funcionando!",
            icon: "./icon.svg",
            badge: "./icon.svg",
            tag: identificador
        });

        registrar("Nova notificação apresentada com sucesso.");

    } catch (erro) {
        registrar("Erro ao apresentar notificação: " + erro.message);
        console.error("Erro na notificação:", erro);
    }
});

// SIMULAR PUSH

$("simulatePush").addEventListener("click", async () => {
    try {
        if (!("serviceWorker" in navigator)) {
            registrar("Service Worker não suportado.");
            return;
        }

        if (!("Notification" in window)) {
            registrar("Notificações não são suportadas neste navegador.");
            return;
        }

        if (Notification.permission !== "granted") {
            const permitido = await solicitarPermissao();

            if (!permitido) return;
        }

        const registration = registroSW || await navigator.serviceWorker.ready;

        if (!registration.active) {
            registrar("Service Worker não está ativo.");
            return;
        }

        registration.active.postMessage({
            type: "SIMULATE_PUSH",
            title: "Push simulado",
            body: "O Service Worker recebeu uma mensagem!",
            tag: "push-simulado-" + Date.now()
        });

        registrar("Mensagem de teste enviada ao Service Worker.");

    } catch (erro) {
        registrar("Erro ao simular Push: " + erro.message);
    }
});

// 5. INSTALAÇÃO

let eventoInstalacao = null;

window.addEventListener("beforeinstallprompt", (evento) => {
    evento.preventDefault();

    eventoInstalacao = evento;

    $("installButton").disabled = false;

    $("installStatus").textContent =
        "Aplicação pronta para instalação";
});

$("installButton").addEventListener("click", async () => {
    if (!eventoInstalacao) {
        registrar(
            "Instalação automática indisponível. Verifique se a PWA já está instalada ou se o navegador oferece instalação pelo menu."
        );

        return;
    }

    try {
        eventoInstalacao.prompt();

        const resultado = await eventoInstalacao.userChoice;

        registrar("Resultado da instalação: " + resultado.outcome);

        eventoInstalacao = null;

        $("installButton").disabled = true;

    } catch (erro) {
        registrar("Erro na instalação: " + erro.message);
    }
});

window.addEventListener("appinstalled", () => {
    $("installStatus").textContent = "PWA instalada";
    registrar("Aplicação instalada com sucesso!");
});

// 6. GEOLOCALIZAÇÃO

$("getLocation").addEventListener("click", () => {
    if (!("geolocation" in navigator)) {
        $("locationStatus").textContent =
            "Geolocalização não suportada.";

        return;
    }

    $("locationStatus").textContent =
        "Solicitando localização...";

    navigator.geolocation.getCurrentPosition(
        (posicao) => {
            const latitude = posicao.coords.latitude;
            const longitude = posicao.coords.longitude;

            $("locationStatus").textContent =
                `Latitude: ${latitude.toFixed(5)} | Longitude: ${longitude.toFixed(5)}`;

            registrar("Localização obtida com sucesso.");
        },

        (erro) => {
            $("locationStatus").textContent =
                "Erro: " + erro.message;

            registrar("Não foi possível obter a localização.");
        }
    );
});

// 7. LOCAL STORAGE

$("saveData").addEventListener("click", () => {
    try {
        localStorage.setItem(
            "pwaLabTeste",
            "Informação salva no navegador!"
        );

        $("storageStatus").textContent = "Informação salva!";

        registrar("Dado salvo no LocalStorage.");

    } catch (erro) {
        registrar("Erro ao salvar dado: " + erro.message);
    }
});

$("readData").addEventListener("click", () => {
    try {
        const dado = localStorage.getItem("pwaLabTeste");

        $("storageStatus").textContent =
            dado || "Nenhuma informação encontrada.";

        registrar("Leitura do LocalStorage realizada.");

    } catch (erro) {
        registrar("Erro ao ler dado: " + erro.message);
    }
});

// 8. SUPORTE DO NAVEGADOR

$("checkSupport").addEventListener("click", () => {
    const recursos = [
        "Service Worker: " + ("serviceWorker" in navigator),
        "Notificações: " + ("Notification" in window),
        "Geolocalização: " + ("geolocation" in navigator),
        "Cache API: " + ("caches" in window),
        "LocalStorage: " + ("localStorage" in window),
        "Push API: " + ("PushManager" in window)
    ];

    $("supportStatus").textContent =
        recursos.join(" | ");

    registrar("Compatibilidade das APIs verificada.");
});

// 9. OUTROS BOTÕES

$("reloadPage").addEventListener("click", () => {
    location.reload();
});

$("clearLog").addEventListener("click", () => {
    $("activityLog").replaceChildren();
    registrar("Histórico reiniciado.");
});

// 10. INTERFACE (painel de ações, seções recolhíveis)

const sheet = $("sheet");
let tileAtivo = null;
let observador = null;

function abrirPainel(tile) {
    tileAtivo = tile;
    const idPainel = tile.dataset.panel;

    document.querySelectorAll(".panel").forEach(p => {
        p.hidden = p.id !== idPainel;
    });

    $("sheetTitle").textContent = tile.dataset.title;
    $("sheetIcon").replaceChildren(tile.querySelector(".ico").cloneNode(true));

    const origem = tile.querySelector("p");
    const copiar = () => { $("sheetStatus").textContent = origem.textContent; };
    copiar();

    observador?.disconnect();
    observador = new MutationObserver(copiar);
    observador.observe(origem, { childList: true, characterData: true, subtree: true });

    sheet.hidden = false;
    sheet.querySelector(".sheet-close").focus();
}

function fecharPainel() {
    sheet.hidden = true;
    observador?.disconnect();
    tileAtivo?.focus();
}

document.querySelectorAll(".tile").forEach(tile =>
    tile.addEventListener("click", () => abrirPainel(tile))
);

sheet.querySelectorAll("[data-close]").forEach(el =>
    el.addEventListener("click", fecharPainel)
);

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) fecharPainel();
});

function alternar(botao, alvo) {
    botao.addEventListener("click", () => {
        const abrir = alvo.hidden;
        alvo.hidden = !abrir;
        botao.setAttribute("aria-expanded", String(abrir));
    });
}

alternar($("toggleMore"), $("moreGrid"));
alternar($("toggleLog"), $("logBody"));

// 11. INICIALIZAÇÃO

async function iniciar() {
    verificarConexao();

    await registrarSW();

    await verificarCache();

    $("installStatus").textContent =
        window.matchMedia("(display-mode: standalone)").matches
            ? "Aplicação instalada ou em modo standalone"
            : "Aplicação aberta no navegador";

    $("notificationStatus").textContent =
        "Notification" in window
            ? Notification.permission
            : "Não suportado";

    $("installButton").disabled = true;

    window.addEventListener("focus", () => {
        if ("Notification" in window) {
            $("notificationStatus").textContent = Notification.permission;
        }
    });

    registrar("PWA Lab inicializado.");
}

iniciar();
