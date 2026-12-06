
const CACHE_NAME = "pwa-lab-v4";

const ARQUIVOS = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./manifest.json",
    "./icons/icon.svg",
    "./icons/icon-192.png",
    "./icons/icon-512.png"
];


// INSTALAÇÃO
self.addEventListener("install", (evento) => {

    evento.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(ARQUIVOS))
            .then(() => self.skipWaiting())
    );

});

// ATIVAÇÃO
self.addEventListener("activate", (evento) => {

    evento.waitUntil(
        caches.keys()
            .then((nomes) => Promise.all(
                nomes
                    .filter(nome => nome.startsWith("pwa-lab-") && nome !== CACHE_NAME)
                    .map(nome => caches.delete(nome))
            ))
            .then(() => self.clients.claim())
    );

});

// INTERCEPTAR REQUISIÇÕES
self.addEventListener("fetch", (evento) => {

    const requisicao = evento.request;

    if (requisicao.method !== "GET") {
        return;
    }

    evento.respondWith(

        caches.match(requisicao).then(async (respostaCache) => {

            if (respostaCache) {
                return respostaCache;
            }

            try {

                const resposta = await fetch(requisicao);

                if (resposta.ok &&
                    new URL(requisicao.url).origin === self.location.origin) {

                    const cache = await caches.open(CACHE_NAME);

                    await cache.put(requisicao, resposta.clone());

                }

                return resposta;

            } catch (erro) {

                // Se uma navegação falhar, entregar a página armazenada.
                if (requisicao.mode === "navigate") {

                    return (await caches.match("./index.html")) || new Response(
                        "Aplicação indisponível offline. Conecte-se à internet e tente novamente.",
                        { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }
                    );

                }

                return new Response("Você está offline.", {
                    status: 503,
                    headers: {
                        "Content-Type": "text/plain; charset=utf-8"
                    }
                });

            }

        })

    );

});

// MENSAGEM DE TESTE ENVIADA PELA APLICAÇÃO
self.addEventListener("message", (evento) => {

    if (evento.data?.type === "SIMULATE_PUSH") {

        evento.waitUntil(

            self.registration.showNotification(
                evento.data.title,
                {
                    body: evento.data.body,
                    icon: "./icons/icon.svg",
                    tag: evento.data.tag || "push-simulado-" + Date.now()
                }
            )

        );

    }

});

// RECEBIMENTO DE PUSH REAL
self.addEventListener("push", (evento) => {

    let dados = {
        title: "PWA Lab",
        body: "Você recebeu uma nova notificação!"
    };

    if (evento.data) {

        try {
            dados = evento.data.json();
        } catch {
            dados.body = evento.data.text();
        }

    }

    evento.waitUntil(

        self.registration.showNotification(
            dados.title || "PWA Lab",
            {
                body: dados.body || "Nova mensagem recebida.",
                icon: "./icons/icon.svg",
                data: {
                    url: "./"
                }
            }
        )

    );

});

// CLIQUE NA NOTIFICAÇÃO
self.addEventListener("notificationclick", (evento) => {

    evento.notification.close();

    evento.waitUntil(

        self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        }).then((clientes) => {

            for (const cliente of clientes) {

                if ("focus" in cliente) {
                    return cliente.focus();
                }

            }

            return self.clients.openWindow("./");

        })

    );

});
