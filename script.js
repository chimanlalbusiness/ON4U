/*
  Scrollytelling Engine for ON4U
  v3 — event-driven (no rAF loop), passive listeners, process state fixed
*/

document.addEventListener("DOMContentLoaded", () => {
    const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ── Header scroll state ──────────────────────────────────────────────
    const header = document.querySelector(".header");
    if (header) {
        window.addEventListener("scroll", () => {
            header.classList.toggle("is-scrolled", window.scrollY > 8);
        }, { passive: true });

        // Header theme = data-theme of the section whose top has passed the header height
        function updateHeaderTheme() {
            let activeTheme = 'dark'; // hero starts dark
            const sections = Array.from(document.querySelectorAll('[data-theme]'));
            for (let i = sections.length - 1; i >= 0; i--) {
                const s = sections[i];
                if (window.scrollY >= s.offsetTop - 80) {
                    activeTheme = s.getAttribute('data-theme') || 'light';
                    break;
                }
            }
            if (activeTheme === 'dark') {
                header.classList.add('is-dark');
            } else {
                header.classList.remove('is-dark');
            }
        }
        window.addEventListener("scroll", updateHeaderTheme, { passive: true });
        updateHeaderTheme();
    }

    // ── Mobile menu ──────────────────────────────────────────────────────
    const menuToggle = document.querySelector(".mobile-menu-toggle");
    const mobileNav = document.getElementById("mobile-nav");
    if (menuToggle && mobileNav) {
        menuToggle.addEventListener("click", () => {
            const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
            menuToggle.setAttribute("aria-expanded", String(!isOpen));
            mobileNav[isOpen ? "setAttribute" : "removeAttribute"]("hidden", "");
        });
        mobileNav.querySelectorAll("a").forEach((a) =>
            a.addEventListener("click", () => {
                menuToggle.setAttribute("aria-expanded", "false");
                mobileNav.setAttribute("hidden", "");
            }),
        );
    }

    // ── Divisões drawers ─────────────────────────────────────────────────
    const exploreButtons = document.querySelectorAll(".btn-explore");
    const divDrawers = document.querySelectorAll(".div-drawer");
    const closeButtons = document.querySelectorAll(".drawer-close");
    exploreButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const id = btn.getAttribute("data-drawer-target");
            const dialog = document.querySelector(`.div-drawer[data-drawer="${id}"]`);
            if (dialog && typeof dialog.showModal === "function") {
                document.body.style.overflow = "hidden";
                dialog.showModal();
            }
        });
    });
    function closeDialog(d) {
        d.close();
        document.body.style.overflow = "";
    }
    closeButtons.forEach((btn) => {
        const dialog = btn.closest(".div-drawer");
        if (dialog) btn.addEventListener("click", () => closeDialog(dialog));
    });
    divDrawers.forEach((dialog) => {
        dialog.addEventListener("click", (e) => {
            const rect = dialog.getBoundingClientRect();
            if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
                closeDialog(dialog);
        });
    });

    // ── Reduced-motion bail-out ──────────────────────────────────────────
    if (REDUCED) {
        document.querySelectorAll('.scrolly-section').forEach(s => {
            s.style.setProperty('--opacity-in', 1);
            s.style.setProperty('--y-in', 0);
            s.style.setProperty('--opacity-out', 1);
            s.style.setProperty('--scale-out', 1);
            s.style.setProperty('--text-in', 1);
            s.style.setProperty('--vis-in', 1);
            s.style.setProperty('--p', 0.5);
        });
        // Show all process phases normally
        document.querySelectorAll('.processo-phase').forEach(p => p.classList.remove('is-active'));
        const firstPhase = document.querySelector('.processo-phase[data-phase="1"]');
        if (firstPhase) firstPhase.classList.add('is-active');
        const mapWrapper = document.querySelector('.map-component-wrapper');
        if (mapWrapper) mapWrapper.classList.add('is-visible');
        return;
    }

    // ── Scrollytelling Engine ────────────────────────────────────────────
    const sections = document.querySelectorAll('.scrolly-section');
    const processPhases = document.querySelectorAll('.processo-phase');
    const svgNodes = document.querySelectorAll('.flow-node');
    const svgLinks = document.querySelectorAll('.flow-link.active-overlay');
    const svgBall = document.querySelector('.flow-ball');

    const mapWrapper = document.querySelector('.map-component-wrapper');
    let mapTriggered = false;

    // Process section: reset to phase 1 when entering, advance via scroll within section
    const nodeMap = {
        1: ["start", "pedido"],
        2: ["start", "pedido", "validacao"],
        3: ["start", "pedido", "validacao", "orcamento", "logistica"],
        4: ["start", "pedido", "validacao", "orcamento", "logistica", "entrega"],
    };
    const ballTargetMap = {
        1: { cx: 110, cy: 120 },
        2: { cx: 190, cy: 120 },
        3: { cx: 220, cy: 120 },
        4: { cx: 430, cy: 120 },
    };

    // updateProcessLogic based on stuck progress (0 to 1)
    function updateProcessLogic(pStuck) {
        let phase = 1;
        if (pStuck > 0.25) phase = 2;
        if (pStuck > 0.50) phase = 3;
        if (pStuck > 0.75) phase = 4;

        processPhases.forEach(p => p.classList.toggle("is-active", parseInt(p.dataset.phase) === phase));
        const targetNodes = nodeMap[phase] || [];
        svgNodes.forEach(n => n.classList.toggle("is-active", targetNodes.includes(n.getAttribute("data-node"))));
        svgLinks.forEach(l => l.classList.toggle("is-active", parseInt(l.getAttribute("data-phase-target")) <= phase));
        if (svgBall && ballTargetMap[phase]) {
            const bTarget = ballTargetMap[phase];
            svgBall.style.transform = `translate(${bTarget.cx - 30}px, ${bTarget.cy - 120}px)`;
        }
    }

    // Reset process to phase 1
    function resetProcess() {
        processPhases.forEach(p => p.classList.toggle("is-active", parseInt(p.dataset.phase) === 1));
        const targetNodes = nodeMap[1] || [];
        svgNodes.forEach(n => n.classList.toggle("is-active", targetNodes.includes(n.getAttribute("data-node"))));
        svgLinks.forEach(l => l.classList.remove("is-active"));
        if (svgBall && ballTargetMap[1]) {
            const bTarget = ballTargetMap[1];
            svgBall.style.transform = `translate(${bTarget.cx - 30}px, ${bTarget.cy - 120}px)`;
        }
    }

    // ── Mobile Process Phase Handlers ────────────────────────────────────
    const mobileSteps = document.querySelectorAll('.mobile-step');
    let mobilePhase = 1;

    function isMobileView() {
        return window.innerWidth < 900;
    }

    function updateMobilePhase(phase) {
        // Update tab pills
        processPhases.forEach(p => p.classList.toggle("is-active", parseInt(p.dataset.phase) === phase));
        
        // Update mobile stepper
        mobileSteps.forEach(step => {
            const stepNum = parseInt(step.dataset.step);
            step.classList.toggle("is-complete", stepNum < phase);
            step.classList.toggle("is-active", stepNum === phase);
        });

        // Update SVG diagram (in case it's visible)
        const targetNodes = nodeMap[phase] || [];
        svgNodes.forEach(n => n.classList.toggle("is-active", targetNodes.includes(n.getAttribute("data-node"))));
        svgLinks.forEach(l => l.classList.toggle("is-active", parseInt(l.getAttribute("data-phase-target")) <= phase));
        if (svgBall && ballTargetMap[phase]) {
            const bTarget = ballTargetMap[phase];
            svgBall.style.transform = `translate(${bTarget.cx - 30}px, ${bTarget.cy - 120}px)`;
        }
    }

    // Attach click handlers to phase tabs (mobile only)
    processPhases.forEach(phaseEl => {
        phaseEl.addEventListener('click', (e) => {
            if (!isMobileView()) return;
            e.preventDefault();
            e.stopPropagation();
            mobilePhase = parseInt(phaseEl.dataset.phase);
            updateMobilePhase(mobilePhase);
            phaseEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        });
    });

    // Attach click handlers to mobile stepper steps
    mobileSteps.forEach(step => {
        step.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            mobilePhase = parseInt(step.dataset.step);
            updateMobilePhase(mobilePhase);
            const matchingPhase = document.querySelector(`.processo-phase[data-phase="${mobilePhase}"]`);
            if (matchingPhase) {
                matchingPhase.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
        });
    });

    // Initialize mobile phase on load
    if (isMobileView()) {
        updateMobilePhase(mobilePhase);
    }

    // ── Compute + apply scroll variables for ONE section ─────────────────
    function updateSection(sec, idx, y, vh) {
        // Use getBoundingClientRect().top + scrollY for absolute position, as offsetTop 
        // can be relative to parent containers (like .light-zone)
        const rect = sec.getBoundingClientRect();
        const top = rect.top + y;
        const h = sec.offsetHeight;

        // Entrance progress (0 to 1 as section slides up to stick)
        let pEnter = (y - (top - vh)) / vh;
        pEnter = Math.min(1, Math.max(0, pEnter));

        // Stuck progress (0 to 1 while pinned)
        let stickTime = Math.max(1, h - vh);
        let pStuck = (y - top) / stickTime;
        pStuck = Math.min(1, Math.max(0, pStuck));

        if (idx === 0 && y < 0) {
            pEnter = 1;
            pStuck = 0; // mobile rubber-band guard
        }

        // Base background is opaque from the start to prevent overlapping gradient transparency
        let pBgIn = 1;

        let pTextIn = 0;
        let pVisIn = 0;
        let pOut = pStuck > 0.85 ? (pStuck - 0.85) / 0.15 : 0;

        let pGlow = 0; // The glow element opacity

        if (idx === 0) {
            pBgIn = 1;
            pTextIn = 1;
            pVisIn = 1;
            pGlow = 1; // Hero glow is visible initially
            // Hero exits earlier so it doesn't stay dead on screen
            pOut = pStuck > 0.60 ? (pStuck - 0.60) / 0.40 : 0;
        } else {
            // Make content visible even earlier for a smoother transition
            pTextIn = pEnter > 0.05 ? Math.min(1, (pEnter - 0.05) / 0.4) : 0;
            pVisIn = pEnter > 0.1 ? Math.min(1, (pEnter - 0.1) / 0.4) : 0;
            pGlow = pEnter > 0.1 ? Math.min(1, (pEnter - 0.1) / 0.5) : 0;

            if (pStuck > 0) {
                pTextIn = 1;
                pVisIn = 1;
                pGlow = 1;
            }
        }

        const easeText = 1 - Math.pow(1 - pTextIn, 3);
        const easeVis = 1 - Math.pow(1 - pVisIn, 3);
        const opacityOut = Math.max(0, 1 - pOut);
        const scaleOut = 1 - pOut * 0.05;

        if (isMobileView()) {
            sec.style.setProperty('--bg-in', '1');
            sec.style.setProperty('--opacity-out', '1');
            sec.style.setProperty('--scale-out', '1');
            sec.style.setProperty('--text-in', '1');
            sec.style.setProperty('--vis-in', '1');
            sec.style.setProperty('--glow-in', '0'); // Optional: hide glow on mobile
            sec.style.setProperty('--p', '0.5');
        } else {
            sec.style.setProperty('--bg-in', pBgIn.toFixed(3));
            sec.style.setProperty('--opacity-out', opacityOut.toFixed(3));
            sec.style.setProperty('--scale-out', scaleOut.toFixed(3));
            sec.style.setProperty('--text-in', easeText.toFixed(3));
            sec.style.setProperty('--vis-in', easeVis.toFixed(3));
            sec.style.setProperty('--glow-in', pGlow.toString());
            sec.style.setProperty('--p', pStuck.toFixed(3));
        }

        // Expose pStuck as generic p just in case
        sec.style.setProperty('--p', pStuck.toFixed(3));

        // Process section (skip on mobile - use click handlers instead)
        if (sec.id === 'process' && !isMobileView()) {
            if (pStuck > 0) {
                updateProcessLogic(pStuck);
            } else {
                resetProcess();
            }
        }

        // Map trigger
        if (sec.id === 'map-hub' && (pEnter > 0.5 || isMobileView()) && !mapTriggered) {
            mapTriggered = true;
            if (mapWrapper && window.initWorldMap) {
                window.initWorldMap();
                mapWrapper.classList.add('is-visible');
            }
        }
    }

    // ── EVENT-DRIVEN scroll handler (passive, no rAF loop) ───────────────
    function onScroll() {
        const y = window.scrollY;
        const vh = window.innerHeight;
        sections.forEach((sec, idx) => updateSection(sec, idx, y, vh));
    }

    // Kick-off once on load
    onScroll();

    // Listen to scroll events (passive = browser never waits for us)
    window.addEventListener('scroll', onScroll, { passive: true });

    // Also update on resize (layout might shift)
    window.addEventListener('resize', onScroll, { passive: true });

    // Enable CSS transitions after first paint
    setTimeout(() => {
        document.querySelectorAll('.anim-text, .anim-visual').forEach(el => {
            el.style.transition = 'opacity 0.8s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1)';
        });
    }, 100);
});

/* ══════════════════════════════════════════════════════════════
   i18n — PT (source copy) ⇄ EN language switch.
   The HTML ships in Portuguese; this walks the DOM and swaps any
   string found in DICT for its English version. A minimal flag
   switcher is injected into the header on every page. The choice
   persists in localStorage ('on4u-lang'). Strings absent from the
   dictionary simply stay in Portuguese (graceful, incremental).
   ══════════════════════════════════════════════════════════════ */
(function () {
  var STORAGE = 'on4u-lang';
  var DICT = {
    "Divisões": "Divisions",
    "Produção & Criatividade": "Production & Creative",
    "Operação Internacional": "International Operations",
    "Health & Care": "Health & Care",
    "Informática": "IT",
    "Projetos": "Projects",
    "Contacto": "Contact",
    "Pedir orçamento": "Request a quote",
    "Para equipas de Compras e Operações": "For Procurement and Operations teams",
    "Fornecimento e operação internacional por pedido, com controlo.": "On-demand international sourcing and operations, with control.",
    "Recebemos requisitos, validamos viabilidade e documentação, e coordenamos a execução até à entrega.": "We receive requirements, validate feasibility and documentation, and coordinate execution through to delivery.",
    "Sem catálogo fixo — cada pedido é tratado individualmente": "No fixed catalog — each request is handled individually",
    "Validação de viabilidade antes de avançar": "Feasibility validation before proceeding",
    "Documentação e coordenação integradas até entrega": "Integrated documentation and coordination through delivery",
    "Ver as divisões": "See the divisions",
    "Import · Export · Distribuição": "Import · Export · Distribution",
    "Sourcing · Fornecimento": "Sourcing · Supply",
    "Catálogo · Equipamento": "Catalog · Equipment",
    "Produção": "Production",
    "Design · Stands · Materiais": "Design · Stands · Materials",
    "sede": "headquarters",
    "STP · GB": "STP · GB",
    "presença": "presence",
    "CN · IN": "CN · IN",
    "escritórios": "offices",
    "Operações Internacionais": "International Operations",
    "Importação": "Import",
    "Exportação": "Export",
    "Distribuição": "Distribution",
    "Logística": "Logistics",
    "Quatro áreas. Um processo. Um ponto de contacto.": "Four areas. One process. One point of contact.",
    "Produção, comunicação visual e execução para projetos corporativos.": "Production, visual communication and execution for corporate projects.",
    "Stands, eventos e brinde corporativo": "Stands, events and corporate gifts",
    "Impressão, sinalética e materiais": "Printing, signage and materials",
    "Fardamentos e identidade visual": "Uniforms and visual identity",
    "Ver produção →": "View production →",
    "Importação, exportação e distribuição por pedido, com coordenação de ponta a ponta.": "On-demand import, export and distribution, with end-to-end coordination.",
    "Fornecimento & coordenação logística": "Supply & logistics coordination",
    "Documentação e processos alfandegários": "Documentation and customs procedures",
    "Aéreo · Terrestre · Marítimo": "Air · Land · Sea",
    "Ver operação →": "View operations →",
    "Seleção por itens e envio de pedido": "Item-by-item selection and request submission",
    "Validação manual antes da proposta": "Manual validation before the proposal",
    "Resposta com orçamento + próximos passos": "Response with a quote + next steps",
    "Distribuidor Certificado": "Certified Distributor",
    "Infarmed - Autoridade Nacional": "Infarmed - National Authority",
    "Ver Health & Care →": "View Health & Care →",
    "Catálogo suportado por parceiro especializado — acesso direto e encaminhamento simplificado.": "Catalog supported by a specialized partner — direct access and streamlined routing.",
    "Acesso direto ao catálogo": "Direct access to the catalog",
    "Pedidos no ambiente dedicado": "Orders in the dedicated environment",
    "Encaminhamento simplificado": "Streamlined routing",
    "Aceder →": "Access →",
    "Sem promessas vagas: pedido → validação → proposta → execução.": "No vague promises: request → validation → proposal → execution.",
    "Projetos selecionados": "Selected projects",
    "Execução visível.": "Visible execution.",
    "Exemplos de projetos e entregas onde o importante foi coordenar requisitos, prazos e operação.": "Examples of projects and deliveries where the priority was coordinating requirements, deadlines and operations.",
    "O que foi pedido (requisitos)": "What was requested (requirements)",
    "O que foi validado (condições/documentação)": "What was validated (terms/documentation)",
    "O que foi entregue (resultado operacional)": "What was delivered (operational outcome)",
    "Stands & Eventos": "Stands & Events",
    "Stand Repsol, Ativação Corporativa": "Repsol Stand, Corporate Activation",
    "Ver detalhes": "View details",
    "Santa Casa da Misericórdia, Presença Institucional": "Santa Casa da Misericórdia, Institutional Presence",
    "Fardamentos e Merchandising Corporativo, HBD": "Corporate Uniforms and Merchandising, HBD",
    "Identidade Visual & Produção": "Visual Identity & Production",
    "Banco Central, São Tomé e Príncipe": "Central Bank, São Tomé e Príncipe",
    "Identidade Visual & Materiais Corporativos": "Visual Identity & Corporate Materials",
    "Fardamentos & Equipamentos": "Uniforms & Equipment",
    "Equipamento Especializado, Operação Internacional": "Specialized Equipment, International Operations",
    "Ver projetos": "View projects",
    "Mostramos apenas o que pode ser partilhado.": "We show only what can be shared.",
    "Como funciona": "How it works",
    "Interlocutor ON4U": "Your ON4U contact",
    "O mesmo em todas as etapas": "The same one at every stage",
    "Recebido": "Received",
    "Em validação": "Under review",
    "Proposta enviada": "Proposal sent",
    "Em execução": "In progress",
    "Entregue": "Delivered",
    "Especificações": "Specifications",
    "Quantidades": "Quantities",
    "Enquadramento": "Scope",
    "Prazos e etapas": "Timeline and stages",
    "Marco 1": "Milestone 1",
    "Marco 2": "Milestone 2",
    "Marco 3": "Milestone 3",
    "Entrega": "Delivery",
    "Projeto": "Project",
    "Objetivo": "Goal",
    "Peças": "Pieces",
    "Local e data": "Venue and date",
    "Proposta com etapas": "Proposal with stages",
    "Em produção": "In production",
    "Impressão": "Print",
    "Evento": "Event",
    "Em montagem": "Assembling",
    "Pronto": "Ready",
    "Entrega no local": "On-site delivery",
    "Do requisito à entrega, com um único interlocutor.": "From requirement to delivery, with a single point of contact.",
    "A ON4U trabalha por pedido, sem catálogo fixo: cada requisito é validado antes de avançar e acompanhado por uma só pessoa até à entrega.": "ON4U works on demand, with no fixed catalog: each requirement is validated before proceeding and handled by a single person through to delivery.",
    "Requisito": "Requirement",
    "Recebemos o pedido com especificações, quantidades, destino e prazo.": "We receive the request with specifications, quantities, destination and deadline.",
    "Validação": "Validation",
    "Confirmamos viabilidade, condições e documentação necessária antes de avançar.": "We confirm feasibility, terms and required documentation before proceeding.",
    "Proposta": "Proposal",
    "Devolvemos enquadramento, prazos e etapas de execução.": "We return scope, deadlines and execution stages.",
    "Execução": "Execution",
    "Coordenamos a operação por marcos até à entrega.": "We coordinate the operation by milestones through to delivery.",
    "Para projetos internacionais, veja como coordenamos a operação de ponta a ponta.": "For international projects, see how we coordinate the operation end to end.",
    "Presença": "Presence",
    "Base em Portugal. Operação em pontos-chave.": "Based in Portugal. Operations at key points.",
    "A ON4U tem sede em Sintra (Portugal), presença operacional em São Tomé e Príncipe e na Guiné-Bissau, e escritórios na China e na Índia.": "ON4U is headquartered in Sintra (Portugal), with operational presence in São Tomé e Príncipe and Guiné-Bissau, and offices in China and India.",
    "Sede": "Headquarters",
    "Presença operacional": "Operational presence",
    "Índia": "India",
    "Escritório": "Office",
    "Parceiros.": "Partners.",
    "Perguntas frequentes": "Frequently asked questions",
    "O essencial, em poucas linhas.": "The essentials, in a few lines.",
    "O que faz a ON4U?": "What does ON4U do?",
    "A ON4U é uma empresa B2B portuguesa que coordena importação, produção, sourcing e distribuição nacional e internacional por pedido, organizada em quatro divisões: Produção & Criatividade, Operação Internacional, Health & Care e Informática. Não trabalha com catálogo fixo — cada requisito é validado antes de avançar e acompanhado por um único ponto de contacto até à entrega.": "ON4U is a Portuguese B2B company that coordinates on-demand import, production, sourcing and domestic and international distribution, organized into four divisions: Production & Creative, International Operations, Health & Care and IT. It does not work with a fixed catalog — each requirement is validated before proceeding and handled by a single point of contact through to delivery.",
    "Próximo passo": "Next step",
    "Envie o pedido. Receba proposta operacional e próximos passos.": "Send your request. Receive an operational proposal and next steps.",
    "Partilhe o que precisa, destino e prazo. Validamos viabilidade e devolvemos uma proposta com etapas claras.": "Share what you need, the destination and the deadline. We validate feasibility and return a proposal with clear stages.",
    "O que precisa": "What you need",
    "Quantidade / volumes (se souber)": "Quantity / volumes (if known)",
    "Destino e prazo desejado": "Destination and desired deadline",
    "Se faltar informação, começamos pelo essencial e alinhamos o restante.": "If information is missing, we start with the essentials and align the rest.",
    "ON4U, Importação, fornecimento e distribuição nacional e internacional por pedido.": "ON4U, on-demand domestic and international import, supply and distribution.",
    "Base em Portugal, presença em São Tomé e Príncipe e Guiné-Bissau, e escritórios na China e na Índia.": "Based in Portugal, with presence in São Tomé e Príncipe and Guiné-Bissau, and offices in China and India.",
    "Empresa": "Company",
    "Portefólio": "Portfolio",
    "Sobre a ON4U": "About ON4U",
    "Contactos": "Contacts",
    "Contactos Oficiais": "Official Contacts",
    "Certificação": "Certification",
    "Infarmed — Cert. 1866/DM/2023": "Infarmed — Cert. 1866/DM/2023",
    "Compromisso Pagamento Pontual 2026": "On-Time Payment Commitment 2026",
    "© 2026 ON4U. Todos os direitos reservados.": "© 2026 ON4U. All rights reserved.",
    "Privacidade": "Privacy",
    "Termos": "Terms",
    "Deslize para explorar": "Scroll to explore",
    "(opcional)": "(optional)",
    "2635-634 Rio de Mouro, Portugal": "2635-634 Rio de Mouro, Portugal",
    "A ON4U é distribuidor certificado?": "Is ON4U a certified distributor?",
    "A ON4U é distribuidora certificada pela Infarmed — Autoridade Nacional do Medicamento e Produtos de Saúde, ao abrigo do certificado n.º 1866/DM/2023.": "ON4U is a distributor certified by Infarmed — the National Authority of Medicines and Health Products, under certificate no. 1866/DM/2023.",
    "A Operação Internacional da ON4U coordena importação, exportação, sourcing e distribuição por pedido — incluindo documentação, processos alfandegários e transporte aéreo, terrestre e marítimo.": "ON4U's International Operations coordinates import, export, sourcing, and distribution on demand — including documentation, customs procedures, and air, road, and sea transportation.",
    "A certificação está disponível para consulta. É a base sobre a qual fazemos o sourcing e o fornecimento de produtos de saúde por pedido.": "The certification is available for review. It is the foundation on which we source and supply health products on demand.",
    "A divisão de Informática assenta num catálogo dedicado, mantido com um parceiro especializado em equipamento informático. O acesso é direto e o pedido é encaminhado de forma simplificada — com a identidade ON4U a garantir consistência.": "The IT division is built on a dedicated catalog, maintained with a partner specialized in IT equipment. Access is direct and requests are routed in a simplified way — with the ON4U identity ensuring consistency.",
    "A validação é manual e feita item a item, antes da proposta. Revemos requisitos e documentação de cada item — só avança o que está em conformidade.": "Validation is manual and done item by item, before the proposal. We review each item's requirements and documentation — only what is compliant moves forward.",
    "Abrir menu": "Open menu",
    "Aceda ao catálogo do parceiro ou envie o requisito diretamente — tratamos do encaminhamento.": "Access the partner's catalog or send your requirement directly — we handle the routing.",
    "Acede ao catálogo do parceiro a partir desta página. Escolhe o que precisa e o pedido é encaminhado para a ON4U, que acompanha até à resposta. Se preferir, pode enviar o requisito diretamente e nós tratamos do encaminhamento.": "Access the partner's catalog from this page. Choose what you need and the request is routed to ON4U, which follows it through to a response. If you prefer, you can send your requirement directly and we handle the routing.",
    "Aceder ao catálogo": "Access the catalog",
    "Aceder à área": "Access the area",
    "Acompanhamos a entrega e a montagem no local, até estar pronto.": "We oversee delivery and on-site assembly, until everything is ready.",
    "Alguns projetos.": "Selected projects.",
    "Alternar tema": "Toggle theme",
    "Alternar tema claro/escuro": "Toggle light/dark theme",
    "América do Norte": "North America",
    "América do Sul": "South America",
    "Antes de enviar o pedido.": "Before you send your request.",
    "Antes de qualquer compromisso, confirmamos viabilidade, condições e documentação. É o filtro que evita surpresas na alfândega, no prazo ou na qualidade.": "Before any commitment, we confirm feasibility, terms, and documentation. It's the filter that prevents surprises at customs, on the deadline, or in quality.",
    "Apoio a projetos corporativos (ex.: eventos/stands) quando aplicável": "Support for corporate projects (e.g., events/booths) when applicable",
    "Articulação entre recolha, expedição, processos aduaneiros e entrega (quando necessário)": "Coordination across pickup, shipping, customs procedures, and delivery (when needed)",
    "Aéreo": "Air",
    "Banco Central de São Tomé e Príncipe": "Central Bank of São Tomé e Príncipe",
    "Banco Central de São Tomé e Príncipe — identidade visual": "Central Bank of São Tomé e Príncipe — visual identity",
    "Banco Central, São Tomé e Príncipe — Identidade visual": "Central Bank, São Tomé e Príncipe — Visual identity",
    "Base e presença em pontos-chave para a operação internacional.": "A base and presence at key points for international operations.",
    "Base em Portugal": "Based in Portugal",
    "Base em Portugal. Operação internacional ajustada a cada destino.": "Based in Portugal. International operations tailored to each destination.",
    "Bento mosaico": "Bento mosaic",
    "Briefing": "Briefing",
    "Caminho de navegação": "Breadcrumb",
    "Característica": "Feature",
    "Catálogo dedicado suportado por parceiro especializado": "Dedicated catalog supported by a specialized partner",
    "Catálogo dedicado, suportado por parceiro especializado — com acesso direto e encaminhamento simplificado dos pedidos.": "A dedicated catalog, backed by a specialized partner — with direct access and simplified request routing.",
    "Catálogo suportado por parceiro especializado.": "A catalog backed by a specialized partner.",
    "Catálogo via parceiro especializado.": "Catalog via a specialized partner.",
    "Centro operacional": "Operations hub",
    "Cert. 1866/DM/2023": "Cert. 1866/DM/2023",
    "China": "China",
    "China e Índia": "China and India",
    "Cidade ou país": "City or country",
    "Cobertura": "Coverage",
    "Como a Operação Internacional está por trás do sourcing, conseguimos chegar a fornecedores fora do circuito habitual — mantendo a documentação e a conformidade como base.": "Because International Operations is behind the sourcing, we can reach suppliers outside the usual circuit — keeping documentation and compliance as the foundation.",
    "Como acede e quem trata.": "How you access it and who handles it.",
    "Como aceder": "How to access",
    "Como começa um pedido?": "How does a request start?",
    "Como funciona o acesso ao catálogo de Informática.": "How access to the IT catalog works.",
    "Como funciona.": "How it works.",
    "Como trabalhamos": "How we work",
    "Como trabalhamos.": "How we work.",
    "Em produção aplicamos o mesmo processo que corre em toda a ON4U: validamos antes de avançar e coordenamos a execução até ao dia. Em vez de gerir gráfica, montador e fornecedor de têxtil em separado, fala com um único interlocutor.": "In production we apply the same process that runs across ON4U: we validate before moving forward and coordinate execution up to the day. Instead of managing the printer, the fitter and the textile supplier separately, you talk to a single point of contact.",
    "Como é validada a conformidade dos produtos?": "How is product compliance validated?",
    "Conceção, produção e montagem de stands e espaços de marca para feiras e eventos, coordenados para estar prontos no dia.": "Design, production, and assembly of stands and brand spaces for trade shows and events, coordinated to be ready on the day.",
    "Confirmamos viabilidade e prazo, e devolvemos proposta com etapas.": "We confirm feasibility and deadline, and return a proposal with stages.",
    "Confirmamos viabilidade, condições e documentação necessária.": "We confirm feasibility, terms, and required documentation.",
    "Conformidade": "Compliance",
    "Conformidade e pedidos.": "Compliance and requests.",
    "Consolidação — agregação de encomendas para otimizar transporte e custo.": "Consolidation — combining orders to optimize transportation and cost.",
    "Consulta o equipamento disponível sem intermediários.": "Browse the available equipment with no intermediaries.",
    "Contacto | Pedir Orçamento | ON4U": "Contact | Request a Quote | ON4U",
    "Continuar →": "Continue →",
    "Controlo": "Control",
    "Coordenam transporte aéreo, terrestre e marítimo?": "Do you coordinate air, road, and sea transportation?",
    "Coordenamos a operação por marcos até à entrega e fecho.": "We coordinate the operation by milestones through delivery and close-out.",
    "Coordenamos a produção das peças com o prazo do evento como referência.": "We coordinate production of the pieces with the event deadline as the reference.",
    "Coordenação central, validação e próximos passos.": "Central coordination, validation, and next steps.",
    "Coordenação contínua até à entrega e fecho.": "Continuous coordination through delivery and closeout.",
    "Coordenação de produção com foco em prazos e execução": "Production coordination focused on deadlines and execution",
    "Coordenação internacional do fornecimento à entrega.": "International coordination from supply to delivery.",
    "Coordenação operacional por marcos até à entrega, com um único ponto de contacto do início ao fecho.": "Operational coordination by milestones through delivery, with a single point of contact from start to closeout.",
    "De que mercados fazem sourcing?": "Which markets do you source from?",
    "Definida pelo destino, pelo tipo de fornecimento e pelas exigências do projeto.": "Defined by the destination, the type of supply, and the project's requirements.",
    "Descreva o pedido": "Describe the request",
    "Descreva o pedido — produto, serviço ou projeto.": "Describe the request — product, service, or project.",
    "Descreva o requisito — produto, serviço ou projeto.": "Describe the requirement — product, service, or project.",
    "Destino": "Destination",
    "Destino e prazo": "Destination and deadline",
    "Devolvemos orçamento e os próximos passos claros, sem compromisso até confirmar.": "We return a quote and clear next steps, with no commitment until you confirm.",
    "Devolvemos um orçamento e os próximos passos. Não há compromisso até confirmar.": "We return a quote and the next steps. There is no commitment until you confirm.",
    "Diferenciais": "Differentiators",
    "Diga-nos o objetivo, as peças e a data. Validamos o prazo e devolvemos proposta com etapas — para chegar pronto ao dia.": "Tell us the objective, the pieces, and the date. We validate the deadline and return a proposal with stages — so everything arrives ready on the day.",
    "Diga-nos o que precisa, o destino e o prazo. Validamos a viabilidade e devolvemos proposta com etapas claras.": "Tell us what you need, the destination, and the deadline. We validate feasibility and return a proposal with clear stages.",
    "Diga-nos o que precisa, o destino e o prazo. Validamos a viabilidade e devolvemos uma proposta com os próximos passos. Sem compromisso.": "Tell us what you need, the destination, and the deadline. We validate feasibility and return a proposal with the next steps. No commitment.",
    "Diga-nos o que precisa.": "Tell us what you need.",
    "Distribuidor Certificado · Infarmed 1866/DM/2023": "Certified Distributor · Infarmed 1866/DM/2023",
    "Distribuidor certificado pela Infarmed.": "Infarmed-certified distributor.",
    "Distribuidor certificado pela Infarmed. Indica o que precisa — validamos cada item antes de qualquer proposta.": "Infarmed-certified distributor. Tell us what you need — we validate each item before any proposal.",
    "Distribuição — entrega no destino final, dentro ou fora de Portugal.": "Distribution — delivery to the final destination, inside or outside Portugal.",
    "Do briefing à entrega, com uma cara só.": "From briefing to delivery, with a single point of contact.",
    "Documentação e processos alfandegários — preparação e acompanhamento da documentação necessária ao desembaraço.": "Documentation and customs procedures — preparing and tracking the documentation required for customs clearance.",
    "Documentação integrada desde o início": "Documentation integrated from the start",
    "Em produção aplicamos o mesmo processo do resto da ON4U: validamos antes de avançar e coordenamos a execução até ao dia. Em vez de gerir gráfica, montador e fornecedor de têxtil em separado, fala com um único interlocutor.": "In production we apply the same process as the rest of ON4U: we validate before moving forward and coordinate execution right up to the day. Instead of managing the print shop, installer, and textile supplier separately, you talk to a single point of contact.",
    "Email": "Email",
    "Empresa operacional B2B sediada em Portugal, com presença internacional. Coordenamos fornecimento, produção e operação internacional por pedido.": "An operational B2B company headquartered in Portugal, with an international presence. We coordinate supply, production, and international operations on demand.",
    "Enquadramento, prazos e etapas de execução — devolvidos como proposta clara, sem promessas vagas.": "Scope, deadlines, and execution stages — returned as a clear proposal, with no vague promises.",
    "Entrega & montagem": "Delivery & assembly",
    "Enviar pedido": "Send request",
    "Envie o requisito com especificações, quantidades, destino e prazo. Validamos a viabilidade e devolvemos uma proposta com etapas claras. O processo é: requisito → validação → proposta → execução.": "Send the requirement with specifications, quantities, destination, and deadline. We validate feasibility and return a proposal with clear stages. The process is: requirement → validation → proposal → execution.",
    "Equipamento & Fornecimento": "Equipment & Supply",
    "Equipamento e fornecimento — operação internacional": "Equipment and supply — international operations",
    "Equipamento especializado — Operação internacional": "Specialized equipment — International operations",
    "Equipamento especializado — operação internacional": "Specialized equipment — international operations",
    "Equipamento industrial": "Industrial equipment",
    "Equipamento informático para empresas, com parceiro especializado.": "IT equipment for businesses, with a specialized partner.",
    "Equipamento informático para empresas.": "IT equipment for businesses.",
    "Escritórios": "Offices",
    "Escritórios de apoio à origem e sourcing.": "Support offices for origin and sourcing.",
    "Especificações, quantidades, destino, prazo e restrições. Tudo o que define o pedido fica registado antes de qualquer compromisso.": "Specifications, quantities, destination, deadline, and constraints. Everything that defines the request is recorded before any commitment.",
    "Estruturas diferentes conforme a necessidade, mantendo validação, documentação e acompanhamento como base.": "Different structures depending on the need, with validation, documentation, and follow-up as the foundation.",
    "Etapas definidas conforme origem, destino, prazo e restrições do pedido": "Stages defined according to the request's origin, destination, deadline, and constraints",
    "Europa": "Europe",
    "Eventos & stands · Coordenação total": "Events & booths · Full coordination",
    "Eventos e brinde corporativo": "Events and corporate gifts",
    "Ex.: 500 unidades": "E.g., 500 units",
    "Ex.: 500 unidades de fardamento corporativo, entrega em Lisboa": "E.g., 500 units of corporate uniforms, delivery in Lisbon",
    "Ex.: até 30/07/2026, ou \"3 semanas\"": "E.g., by 07/30/2026, or \"3 weeks\"",
    "Ex.: número de unidades, volume estimado.": "E.g., number of units, estimated volume.",
    "Execução & Acompanhamento": "Execution & Follow-Up",
    "Execução local": "Local execution",
    "Exportação — colocação de mercadoria de origem portuguesa em mercados internacionais.": "Export — placing goods of Portuguese origin in international markets.",
    "Falar com Operações": "Talk to Operations",
    "Falar connosco": "Talk to us",
    "Falar sobre um projeto": "Talk about a project",
    "Fardamentos e Merchandising HBD": "HBD Uniforms and Merchandising",
    "Fardamentos e aplicação da identidade visual em têxtil e materiais, para a marca aparecer igual em toda a equipa e em todos os pontos.": "Uniforms and application of the visual identity to textiles and materials, so the brand looks the same across the whole team and at every touchpoint.",
    "Fardamentos e merchandising corporativo, HBD": "Uniforms and corporate merchandising, HBD",
    "Feitos de forma direta, com a identidade ON4U.": "Placed directly, under the ON4U identity.",
    "Filtrar projetos por categoria": "Filter projects by category",
    "Fluxo simples para consulta e pedido": "A simple flow for browsing and ordering",
    "Fornecemos produtos de saúde por pedido. Em vez de um catálogo fixo, partimos do requisito: indica o que precisa e fazemos o sourcing da fonte adequada, com validação de conformidade antes da proposta.": "We supply health products on demand. Instead of a fixed catalog, we start from the requirement: tell us what you need and we source it from the appropriate supplier, with compliance validation before the proposal.",
    "Frase": "Statement",
    "Guiné-Bissau": "Guiné-Bissau",
    "Guiné-Bissau — Presença local & operação": "Guiné-Bissau — Local presence & operations",
    "Guiné-Bissau — presença local e operação": "Guiné-Bissau — local presence and operations",
    "Hardware, periféricos e soluções tecnológicas": "Hardware, peripherals, and technology solutions",
    "Health & Care | Sourcing de Produtos de Saúde | ON4U": "Health & Care | Health Product Sourcing | ON4U",
    "Identidade ON4U para consistência e confiança": "ON4U identity for consistency and trust",
    "Identidade Visual": "Visual Identity",
    "Identidade visual & materiais corporativos": "Visual identity & corporate materials",
    "Identidade visual e materiais corporativos — mockups": "Visual identity and corporate materials — mockups",
    "Importação — entrada de mercadoria de fornecedores internacionais para Portugal e outros destinos.": "Import — bringing goods from international suppliers into Portugal and other destinations.",
    "Importação • Exportação • Distribuição internacional por pedido": "Import • Export • International distribution on demand",
    "Importação, exportação, sourcing e distribuição por pedido.": "Import, export, sourcing, and distribution on demand.",
    "Importação, fornecimento e distribuição internacional por pedido, com controlo.": "International import, supply, and distribution on demand, with control.",
    "Indica os itens pretendidos, com quantidades e destino, e envia o pedido. Não precisa de partir de um catálogo: o pedido define o que procuramos.": "List the items you want, with quantities and destination, and send your request. You don't need to start from a catalog: the request defines what we look for.",
    "Indique os itens, as quantidades e o destino. Validamos cada item e devolvemos orçamento com os próximos passos.": "List the items, quantities, and destination. We validate each item and return a quote with the next steps.",
    "Infarmed — Autoridade Nacional do Medicamento e Produtos de Saúde": "Infarmed — National Authority of Medicines and Health Products",
    "Informática | Equipamento e Catálogo B2B | ON4U": "IT | Equipment and B2B Catalog | ON4U",
    "Integração com a operação internacional quando necessário": "Integration with international operations when needed",
    "Início": "Home",
    "Legal": "Legal",
    "Linha": "Line",
    "Linhas com foco dedicado": "Lines with dedicated focus",
    "Mapa de operação internacional": "International operations map",
    "Mapa — ON4U, Núcleo Empresarial da Abrunheira, Rio de Mouro": "Map — ON4U, Núcleo Empresarial da Abrunheira, Rio de Mouro",
    "Marítimo": "Sea",
    "Materiais impressos, sinalética e suportes de comunicação — da arte final à produção, com consistência entre todas as peças.": "Printed materials, signage, and communication media — from final artwork to production, with consistency across every piece.",
    "Mesmo uma estimativa ajuda. Pode deixar em branco se ainda não souber.": "Even an estimate helps. You can leave it blank if you don't know yet.",
    "Mobile": "Mobile",
    "Mockups de identidade visual": "Visual identity mockups",
    "Modo": "Mode",
    "Modos de transporte": "Modes of transportation",
    "Morada": "Address",
    "Nome": "Name",
    "Não trabalhamos com catálogo fixo: cada necessidade é tratada individualmente, validada antes de avançar e executada com um único ponto de contacto até à entrega.": "We don't work from a fixed catalog: each need is handled individually, validated before moving forward, and executed with a single point of contact through to delivery.",
    "Núcleo Empresarial da Abrunheira (Zona Poente), Armazém 14": "Núcleo Empresarial da Abrunheira (Zona Poente), Warehouse 14",
    "Núcleo Empresarial da Abrunheira (Zona Poente), Armazém 14 2635-634 Rio de Mouro, Portugal": "Núcleo Empresarial da Abrunheira (Zona Poente), Armazém 14 2635-634 Rio de Mouro, Portugal",
    "Núcleo Empresarial da Abrunheira (Zona Poente), Armazém 14, 2635-634 Rio de Mouro, Portugal.": "Núcleo Empresarial da Abrunheira (Zona Poente), Armazém 14, 2635-634 Rio de Mouro, Portugal.",
    "O ON4U Group tem presença em Portugal, São Tomé e Príncipe e Guiné-Bissau, e escritórios na China e na Índia.": "The ON4U Group has a presence in Portugal, São Tomé e Príncipe, and Guiné-Bissau, and offices in China and India.",
    "O ON4U Group é uma empresa B2B sediada em Rio de Mouro, Portugal, que coordena importação, produção, sourcing e distribuição internacional por pedido.": "ON4U Group is a B2B company headquartered in Rio de Mouro, Portugal, coordinating import, production, sourcing, and international distribution on demand.",
    "O modo é decidido na fase de validação, em função de prazo, volume e custo do pedido.": "The mode is decided during the validation phase, based on the request's deadline, volume, and cost.",
    "O pedido segue direto para quem o trata.": "Your request goes straight to the person who handles it.",
    "O que coordenamos": "What we coordinate",
    "O que fazemos.": "What we do.",
    "O que fornecemos.": "What we supply.",
    "O que precisa?": "What do you need?",
    "O que recebo depois de enviar o pedido?": "What do I receive after sending my request?",
    "O que significa": "What it means",
    "O que tratamos num pedido internacional.": "What we handle in an international request.",
    "O serviço": "The service",
    "O sourcing assenta na nossa operação internacional — a mesma máquina de validação, documentação e logística.": "Sourcing is built on our international operations — the same validation, documentation, and logistics machine.",
    "ON4U Group — Importação, fornecimento e distribuição nacional e internacional por pedido.": "ON4U Group — On-demand national and international import, supply, and distribution.",
    "ON4U Homepage": "ON4U Homepage",
    "ON4U por pedido": "ON4U on demand",
    "ON4U | Importação, Produção e Distribuição B2B por Pedido": "ON4U | On-Demand B2B Import, Production, and Distribution",
    "ON4U — Soluções Operacionais": "ON4U — Operational Solutions",
    "ON4U — empresa B2B de fornecimento por pedido.": "ON4U — a B2B on-demand supply company.",
    "Obrigado.": "Thank you.",
    "Onde estamos": "Where we are",
    "Onde operamos.": "Where we operate.",
    "Onde tem de chegar e até quando.": "Where it needs to arrive and by when.",
    "Operamos em quatro divisões — Produção & Criatividade, Operação Internacional, Health & Care e Informática — sobre o mesmo processo. A mesma máquina de sourcing, validação e logística serve as quatro: muda o que se entrega, não a forma como se trabalha.": "We operate four divisions — Production & Creative, International Operations, Health & Care, and IT — on the same process. The same sourcing, validation, and logistics machine serves all four: what changes is what we deliver, not how we work.",
    "Operação internacional por pedido": "International operations on demand",
    "Opção A": "Option A",
    "Opção B": "Option B",
    "Opção C": "Option C",
    "Organização e produção de eventos e brinde corporativo personalizado, do conceito à logística no terreno.": "Organization and production of events and personalized corporate gifts, from concept to on-the-ground logistics.",
    "Origens e destinos por rota rodoviária, dentro de prazos intermédios.": "Origins and destinations along road routes, within intermediate deadlines.",
    "Origens e destinos por rota rodoviária, em prazos intermédios.": "Origins and destinations along road routes, on intermediate deadlines.",
    "Orçamento e próximos passos": "Quote and next steps",
    "PT": "PT",
    "Palco interativo": "Interactive stage",
    "Para fornecimento fora do catálogo, esta divisão liga à nossa operação internacional.": "For supply outside the catalog, this division connects to our international operations.",
    "Para o nosso modelo completo, veja como trabalhamos.": "For our full model, see how we work.",
    "Para onde operamos": "Where we operate",
    "Para onde respondemos?": "Where should we send our reply?",
    "Para produtos de saúde de fonte certificada, veja produtos de saúde por pedido.": "For health products from a certified source, see health products on demand.",
    "Para projetos internacionais, veja como": "For international projects, see how",
    "Parceiro certificado · Catálogo ativo": "Certified partner · Active catalog",
    "Partilhe o que precisa, destino e prazo. Validamos a viabilidade e devolvemos uma proposta com etapas claras, sem promessas vagas.": "Share what you need, the destination, and the deadline. We validate feasibility and return a proposal with clear stages, no vague promises.",
    "Partilhe o que precisa, o destino e o prazo. Validamos a viabilidade e devolvemos uma proposta com etapas claras.": "Share what you need, the destination, and the deadline. We validate feasibility and return a proposal with clear stages.",
    "Passo 1 de 4": "Step 1 of 4",
    "Passo 2 de 4": "Step 2 of 4",
    "Passo 3 de 4": "Step 3 of 4",
    "Passo 4 de 4": "Step 4 of 4",
    "Pedido": "Request",
    "Pedido de orçamento": "Quote request",
    "Pedido → confirmação → validação → proposta + próximos passos.": "Request → confirmation → validation → proposal + next steps.",
    "confirmação": "confirmation",
    "validação": "validation",
    "proposta + próximos passos": "proposal + next steps",
    "Pedidos num ambiente dedicado": "Requests in a dedicated environment",
    "Pedir orçamento | ON4U": "Request a quote | ON4U",
    "Peça orçamento.": "Request a quote.",
    "Por pedido. Não temos catálogo fixo — cada requisito é tratado individualmente, validado antes de avançar e acompanhado até à entrega.": "On demand. We have no fixed catalog — each requirement is handled individually, validated before moving forward, and tracked through delivery.",
    "Portugal": "Portugal",
    "Posso pedir produtos que não estão num catálogo?": "Can I request products that aren't in a catalog?",
    "Prazo": "Deadline",
    "Prazo desejado": "Desired deadline",
    "Prazos curtos, volumes mais pequenos ou alto valor.": "Short deadlines, smaller volumes, or high value.",
    "Principal": "Main",
    "Processo": "Process",
    "Processo curto, claro e auditável.": "A short, clear, auditable process.",
    "Produtos e equipamentos para saúde e bem-estar": "Products and equipment for health and well-being",
    "Produção & Criatividade | Stands, Eventos, Fardamentos | ON4U": "Production & Creative | Stands, Events, Uniforms | ON4U",
    "Produção e comunicação visual para projetos corporativos.": "Production and visual communication for corporate projects.",
    "Progresso do pedido": "Request progress",
    "Projetos": "Projects",
    "Projetos corporativos e eventos com execução estruturada": "Corporate projects and events with structured execution",
    "Projetos onde o que importou foi coordenar requisitos, prazos e operação. Mostramos só o que pode ser partilhado.": "Projects where what mattered was coordinating requirements, deadlines, and operations. We only show what can be shared.",
    "Proposta & Planeamento": "Proposal & Planning",
    "Quando faz sentido": "When it makes sense",
    "Quando precisa?": "When do you need it?",
    "Quando um projeto precisa de fornecimento ou logística internacional, ligamos à nossa operação internacional.": "When a project needs international supply or logistics, we bring in our international operations.",
    "Quantidade / volumes": "Quantity / volumes",
    "Quantidade e destino": "Quantity and destination",
    "Quantidade e destino.": "Quantity and destination.",
    "Quatro divisões, o mesmo processo.": "Four divisions, the same process.",
    "Quatro passos rápidos. Validamos a viabilidade e respondemos com os próximos passos — sem compromisso.": "Four quick steps. We validate feasibility and respond with the next steps — no commitment.",
    "Quem somos": "Who we are",
    "Recebemos": "We receive",
    "Recebemos o que precisa: objetivo, peças, quantidades, local e data.": "We receive what you need: objective, pieces, quantities, location, and date.",
    "Recebemos o requisito → validamos a viabilidade → devolvemos a proposta → coordenamos a execução até à entrega.": "We receive the requirement → validate feasibility → return the proposal → coordinate execution through delivery.",
    "Recebemos o requisito, validamos viabilidade e documentação, e coordenamos sourcing, transporte e desembaraço aduaneiro até à entrega — com um único interlocutor.": "We receive the requirement, validate feasibility and documentation, and coordinate sourcing, transportation, and customs clearance through delivery — with a single point of contact.",
    "Rede de execução": "Execution network",
    "Rede de parceiros": "Partner network",
    "Requisitos": "Requirements",
    "Requisitos confirmados antes de avançar": "Requirements confirmed before moving forward",
    "Requisitos e próximos passos sempre claros.": "Requirements and next steps always clear.",
    "Revemos cada item manualmente — requisitos e documentação — antes de seguir. É aqui que confirmamos que o que vai avançar está em conformidade.": "We review each item manually — requirements and documentation — before proceeding. This is where we confirm that what moves forward is compliant.",
    "Rodoviário": "Road",
    "Rota": "Route",
    "STP • Bissau": "STP • Bissau",
    "Saltar para o conteúdo": "Skip to content",
    "Santa Casa da Misericórdia — Presença institucional": "Santa Casa da Misericórdia — Institutional presence",
    "Santa Casa da Misericórdia — presença institucional": "Santa Casa da Misericórdia — institutional presence",
    "Sede em Portugal, presença operacional em São Tomé e Príncipe e na Guiné-Bissau, e escritórios na China e na Índia — perto da origem e do destino da maioria dos pedidos.": "Headquartered in Portugal, with an operational presence in São Tomé e Príncipe and Guiné-Bissau, and offices in China and India — close to the origin and destination of most requests.",
    "Seguimento por marcos operacionais até ao fecho": "Tracking by operational milestones through closeout",
    "Seleção e pedido": "Selection and request",
    "Seleção por itens e envio de pedido para orçamento": "Item-by-item selection and request submission for a quote",
    "Sem atalhos. Cada fase reduz risco antes de avançar para a seguinte.": "No shortcuts. Each phase reduces risk before moving on to the next.",
    "Sem compromisso. Respondemos com a viabilidade e os próximos passos.": "No commitment. We respond with feasibility and the next steps.",
    "Serviços": "Services",
    "Sim. A ON4U é distribuidora certificada pela Infarmed — Autoridade Nacional do Medicamento e Produtos de Saúde, ao abrigo do certificado n.º 1866/DM/2023. O certificado está disponível para consulta.": "Yes. ON4U is a distributor certified by Infarmed — the National Authority of Medicines and Health Products, under certificate no. 1866/DM/2023. The certificate is available for review.",
    "Sim. A documentação e os processos alfandegários são tratados desde a fase de validação — antes de avançar, confirmamos o que é necessário para o desembaraço no destino.": "Yes. Documentation and customs procedures are handled from the validation phase onward — before moving forward, we confirm what is required for customs clearance at the destination.",
    "Sim. O modo de transporte é decidido na validação, em função do prazo, do volume e do custo de cada pedido.": "Yes. The mode of transportation is decided during validation, based on each request's deadline, volume, and cost.",
    "Sim. Trabalhamos por pedido, sem catálogo fixo. Indica o que precisa e fazemos o sourcing da fonte adequada.": "Yes. We work on demand, with no fixed catalog. Tell us what you need and we source it from the appropriate supplier.",
    "Sobre": "About",
    "Sobre a ON4U | Empresa B2B por Pedido em Portugal": "About ON4U | On-Demand B2B Company in Portugal",
    "Sourcing": "Sourcing",
    "Sourcing de produtos de saúde por pedido. Distribuidor certificado pela Infarmed (Cert. 1866/DM/2023).": "Sourcing of health products on demand. Distributor certified by Infarmed (Cert. 1866/DM/2023).",
    "Sourcing e fornecimento de produtos de saúde por pedido.": "Sourcing and supply of health products on demand.",
    "Sourcing — identificação e validação de fornecedores, com origem na China e na Índia, entre outros.": "Sourcing — identifying and validating suppliers, with origins in China and India, among others.",
    "Stand Repsol": "Repsol Stand",
    "Stand Repsol — Ativação corporativa": "Repsol Stand — Corporate activation",
    "Stand Repsol — ativação corporativa": "Repsol stand — corporate activation",
    "Stand Santa Casa da Misericórdia": "Santa Casa da Misericórdia Stand",
    "Stands e ativações corporativas": "Stands and corporate activations",
    "Prontos no dia do evento": "Ready on the event day",
    "Da arte final à produção": "From final artwork to production",
    "A marca em toda a equipa": "The brand across the whole team",
    "Do conceito ao terreno": "From concept to the ground",
    "Conceção": "Concept",
    "Feiras": "Trade shows",
    "Montagem": "Assembly",
    "Eventos": "Events",
    "Espaços de marca": "Brand spaces",
    "Arte final": "Final artwork",
    "Grande formato": "Large format",
    "Sinalética": "Signage",
    "Vinil": "Vinyl",
    "Expositores": "Displays",
    "Acabamentos": "Finishing",
    "Fardamentos": "Uniforms",
    "Bordado": "Embroidery",
    "Serigrafia": "Screen printing",
    "Têxtil": "Textiles",
    "Identidade": "Identity",
    "Conceito": "Concept",
    "Brindes": "Gifts",
    "Personalização": "Personalization",
    "No terreno": "On the ground",
    "Stands, eventos, fardamentos, sinalética e identidade visual — coordenados do briefing à entrega, com um único interlocutor e o prazo do evento como referência.": "Stands, events, uniforms, signage, and visual identity — coordinated from briefing to delivery, with a single point of contact and the event deadline as the reference.",
    "Stands, eventos, fardamentos, sinalética e identidade visual.": "Stands, events, uniforms, signage, and visual identity.",
    "Suporte local para alinhamentos e execução.": "Local support for alignment and execution.",
    "São Tomé & Príncipe": "São Tomé & Príncipe",
    "São Tomé e Príncipe": "São Tomé e Príncipe",
    "Telefone": "Phone",
    "Tem um projeto com data marcada?": "Have a project with a set date?",
    "Tem um projeto?": "Have a project?",
    "Tem um requisito? Falamos a partir daí.": "Have a requirement? Let's start there.",
    "Temos escritórios na China e na Índia e presença operacional em São Tomé e Príncipe e na Guiné-Bissau. O sourcing parte daí, sem ficar limitado a uma origem: avaliamos a fonte que melhor responde ao requisito.": "We have offices in China and India and an operational presence in São Tomé e Príncipe and Guiné-Bissau. Sourcing starts there, without being limited to a single origin: we evaluate the source that best meets the requirement.",
    "Tenho um único interlocutor ou vários?": "Do I have a single point of contact or several?",
    "Terrestre": "Road",
    "Todos": "All",
    "Trabalham com catálogo fixo ou por pedido?": "Do you work from a fixed catalog or on demand?",
    "Projetos e referências.": "Projects and references.",
    "Projetos e Referências | ON4U": "Projects and References | ON4U",
    "Transporte, manuseamento e processos locais — execução por destino.": "Transportation, handling, and local procedures — execution by destination.",
    "Tratam da documentação e do processo aduaneiro?": "Do you handle documentation and the customs process?",
    "Três frentes, um único padrão: processo e execução.": "Three fronts, one standard: process and execution.",
    "Um interlocutor único, do requisito à entrega.": "A single point of contact, from requirement to delivery.",
    "Um ponto de contacto até ao fecho": "One point of contact through closeout",
    "Um ponto de controlo para validar, coordenar e executar.": "One control point to validate, coordinate, and execute.",
    "Um único ponto de contacto, do requisito à entrega. Não passamos o pedido entre intermediários.": "A single point of contact, from requirement to delivery. We don't pass the request between intermediaries.",
    "Uma data ou um prazo aproximado.": "A date or an approximate timeframe.",
    "Uma só equipa liga fornecedor, transporte e destino. Não passamos o pedido de mão em mão entre intermediários: coordenamos cada etapa e respondemos por todas.": "One team connects supplier, transportation, and destination. We don't pass the request from hand to hand between intermediaries: we coordinate every stage and answer for all of them.",
    "Validamos a viabilidade e respondemos com os próximos passos.": "We validate feasibility and respond with the next steps.",
    "Validação & proposta": "Validation & proposal",
    "Validação manual antes da proposta (requisitos e documentação)": "Manual validation before the proposal (requirements and documentation)",
    "Validação manual e de conformidade": "Manual and compliance validation",
    "Vamos validar a viabilidade e responder em 24–48h úteis. Se o seu cliente de email não abriu, escreva-nos para info@on4u.pt.": "We will validate feasibility and reply within 24–48 business hours. If your email client didn't open, write to us at info@on4u.pt.",
    "Veja o catálogo ou diga-nos o que precisa.": "See the catalog or tell us what you need.",
    "Ver certificado (PDF)": "View certificate (PDF)",
    "Ver certificação": "View certification",
    "Ver como funciona": "See how it works",
    "Ver informática →": "View IT →",
    "Ver o processo completo": "See the full process",
    "Ver operação internacional →": "View international operations →",
    "Ver projetos": "View projects",
    "Ver todos os projetos": "View all projects",
    "Viabilidade confirmada antes de avançar.": "Feasibility confirmed before moving forward.",
    "Viabilidade, condições e documentação necessária. É aqui que se decide o modo de transporte e o que o desembaraço exige.": "Feasibility, terms, and required documentation. This is where the mode of transportation is decided, along with what customs clearance requires.",
    "Voltar ao início": "Back to home",
    "Volumes maiores em que o custo pesa mais do que o prazo.": "Larger volumes where cost outweighs the deadline.",
    "a execução até à entrega.": "execution through delivery.",
    "a proposta": "the proposal",
    "a viabilidade": "feasibility",
    "coordenamos": "coordinate",
    "coordenamos a operação de ponta a ponta": "we coordinate the operation end to end",
    "devolvemos": "return",
    "marcos alternados": "staggered milestones",
    "o processo como um percurso": "the process as a journey",
    "o requisito": "the requirement",
    "passa o rato sobre uma linha": "hover over a row",
    "passa/clica à esquerda →": "hover/click on the left →",
    "tamanhos assimétricos": "asymmetric sizes",
    "tipografia, sem caixas": "typography, no boxes",
    "validamos": "validate",
    "África": "Africa",
    "Ásia Central": "Central Asia",
    "Âmbito": "Scope",
    "Âmbito coordenado": "Coordinated scope",
    "Índice tipográfico": "Typographic index",
    "← Voltar": "← Back",
    "Consolidação": "Consolidation",
    "O sourcing assenta na nossa": "Sourcing is built on our",
    "Para fornecimento fora do catálogo, esta divisão liga à nossa": "For supply beyond the catalog, this division connects to our",
    "Para o nosso modelo completo, veja": "For our full model, see",
    "Para produtos de saúde de fonte certificada, veja": "For health products from a certified source, see",
    "Quando um projeto precisa de fornecimento ou logística internacional, ligamos à nossa": "When a project needs international supply or logistics, we connect it to our",
    "Vamos validar a viabilidade e responder em 24–48h úteis. Se o seu cliente de email não abriu, escreva-nos para": "We will validate feasibility and reply within 24–48 business hours. If your email client did not open, write to us at",
    "Ver Health & Care": "View Health & Care",
    "Ver informática": "View IT",
    "Ver operação internacional": "View international operations",
    "Ver produção": "View production",
    "como trabalhamos": "how we work",
    "operação internacional": "international operations",
    "por pedido": "on demand",
    "produtos de saúde por pedido": "health products on demand",
    "— a mesma máquina de validação, documentação e logística.": "— the same validation, documentation and logistics machine.",
    "— agregação de encomendas para otimizar transporte e custo.": "— grouping orders to optimize transport and cost.",
    "— colocação de mercadoria de origem portuguesa em mercados internacionais.": "— placing goods of Portuguese origin in international markets.",
    "— entrada de mercadoria de fornecedores internacionais para Portugal e outros destinos.": "— bringing in goods from international suppliers to Portugal and other destinations.",
    "— entrega no destino final, dentro ou fora de Portugal.": "— delivery to the final destination, inside or outside Portugal.",
    "— identificação e validação de fornecedores, com origem na China e na Índia, entre outros.": "— identifying and validating suppliers, sourcing from China and India, among others.",
    "— preparação e acompanhamento da documentação necessária ao desembaraço.": "— preparing and tracking the documentation required for customs clearance.",
    "Sem catálogo fixo: cada pedido é tratado individualmente": "No fixed catalog: each request is handled individually",
    "Catálogo suportado por parceiro especializado: acesso direto e encaminhamento simplificado.": "A catalog backed by a specialized partner: direct access and simplified request routing.",
    "Sem promessas vagas: pedido → proposta → validação → execução.": "No vague promises: request → proposal → validation → execution.",
    "A ON4U tem presença em Portugal, São Tomé e Príncipe e Guiné-Bissau, e escritórios na China e na Índia.": "ON4U has a presence in Portugal, São Tomé e Príncipe and Guiné-Bissau, and offices in China and India.",
    "A ON4U é uma empresa B2B portuguesa que coordena importação, produção, sourcing e distribuição nacional e internacional por pedido, organizada em quatro divisões: Produção & Criatividade, Operação Internacional, Health & Care e Informática. Sem catálogo fixo: cada requisito é tratado individualmente, validado antes de avançar e acompanhado por um único ponto de contacto até à entrega.": "ON4U is a Portuguese B2B company that coordinates on-demand import, production, sourcing and domestic and international distribution, organized into four divisions: Production & Creative, International Operations, Health & Care and IT. No fixed catalog: each requirement is handled individually, validated before moving forward and followed by a single point of contact through to delivery.",
    "ON4U Group · Importação, fornecimento e distribuição nacional e internacional por pedido.": "ON4U Group · On-demand domestic and international import, supply and distribution.",
    "ON4U: Soluções Operacionais": "ON4U: Operational Solutions",
    "Recebemos o requisito, validamos viabilidade e documentação, e coordenamos sourcing, transporte e desembaraço aduaneiro até à entrega, com um único interlocutor.": "We receive the requirement, validate feasibility and documentation, and coordinate sourcing, transport and customs clearance through to delivery, with a single point of contact.",
    "Sede em Portugal, presença operacional em São Tomé e Príncipe e na Guiné-Bissau, e escritórios na China e na Índia, perto da origem e do destino da maioria dos pedidos.": "Headquartered in Portugal, with an operational presence in São Tomé e Príncipe and Guiné-Bissau, and offices in China and India, close to where most requests start and end.",
    "Origem & sourcing": "Origin & sourcing",
    "Fuso horário · China UTC+8 · Índia UTC+5:30": "Time zone · China UTC+8 · India UTC+5:30",
    "Ver detalhe": "See details",
    "Fechar": "Close",
    "Ver detalhe: China e Índia": "See details: China and India",
    "Ver detalhe: Base em Portugal": "See details: Based in Portugal",
    "Ver detalhe: São Tomé e Príncipe e Guiné-Bissau": "See details: São Tomé e Príncipe and Guiné-Bissau",
    "Coordenação central": "Central coordination",
    "Destino & execução": "Destination & execution",
    "Fuso horário · UTC+0, o mesmo de Lisboa no inverno": "Time zone · UTC+0, the same as Lisbon in winter",
    "Transporte, manuseamento e processos locais: execução por destino.": "Transport, handling and local procedures: execution per destination.",
    "Modo de transporte": "Transport mode",
    "O modo muda com o pedido. Quem responde, não.": "The mode changes with the request. Who answers for it does not.",
    "Decidido pelo prazo, volume e custo do pedido, executado pela mesma equipa que responde por ele até à entrega.": "Decided by the request's deadline, volume and cost, and carried out by the same team that answers for it through to delivery.",
    "Uma só equipa": "One team",
    "Transporte aéreo": "Air freight",
    "Transporte marítimo": "Sea freight",
    "Transporte rodoviário": "Road freight",
    "Quando o prazo manda.": "When the deadline rules.",
    "Quando o volume manda.": "When volume rules.",
    "Quando a rota manda.": "When the route rules.",
    "Prazo curto, pouco volume ou alto valor. Custa mais, chega antes.": "Short deadline, low volume or high value. Costs more, arrives sooner.",
    "Grande volume e margem de prazo. Custa menos, demora mais.": "Large volume and room on the deadline. Costs less, takes longer.",
    "Origem e destino ligados por estrada. Custo e prazo intermédios.": "Origin and destination linked by road. Mid-range cost and deadline.",
    "Curto": "Short",
    "Médio": "Medium",
    "Longo": "Long",
    "Volume": "Volume",
    "Pequeno": "Small",
    "Grande": "Large",
    "Custo": "Cost",
    "Alto": "High",
    "Baixo": "Low",
    "Modo decidido na fase de validação": "Mode decided at the validation stage",
    "Viabilidade": "Feasibility",
    "Condições": "Terms",
    "Documentação": "Documentation",
    "Prazo, quantidades e origem confirmados antes de qualquer compromisso.": "Deadline, quantities and origin confirmed before any commitment.",
    "Custo total e modo de transporte fechados antes de avançar.": "Total cost and transport mode settled before moving forward.",
    "Requisitos de licenciamento e desembaraço verificados antes do embarque.": "Licensing and clearance requirements checked before shipping.",
    "Enquadramento, prazos e etapas de execução, devolvidos como proposta clara, sem promessas vagas.": "Scope, deadlines and execution stages, returned as a clear proposal, with no vague promises.",
    "Planeamento": "Planning",
    "A Operação Internacional da ON4U coordena importação, exportação, sourcing e distribuição por pedido, incluindo documentação, processos alfandegários e transporte aéreo, terrestre e marítimo.": "ON4U's International Operations coordinates on-demand import, export, sourcing and distribution, including documentation, customs procedures and air, road and sea transport.",
    "Entrada de mercadoria de fornecedores internacionais para Portugal e outros destinos.": "Bringing in goods from international suppliers to Portugal and other destinations.",
    "Colocação de mercadoria em mercados internacionais, de origem portuguesa ou estrangeira.": "Placing goods in international markets, of Portuguese or foreign origin.",
    "Identificação e validação de fornecedores, com origem na China e na Índia, entre outros.": "Identifying and validating suppliers, sourcing from China and India, among others.",
    "Agregação de encomendas para otimizar transporte e custo.": "Grouping orders to optimize transport and cost.",
    "Preparação e acompanhamento da documentação necessária ao desembaraço.": "Preparing and tracking the documentation required for customs clearance.",
    "Entrega no destino final, dentro ou fora de Portugal.": "Delivery to the final destination, inside or outside Portugal.",
    "Documentação e alfândegas": "Documentation & customs",
    "O modo de transporte, aéreo, marítimo ou rodoviário, é decidido na fase de validação, em função de prazo, volume e custo do pedido.": "The transport mode, air, sea or road, is decided at the validation stage, according to the request's deadline, volume and cost.",
    "Por pedido, sem catálogo fixo: cada requisito é tratado individualmente, validado antes de avançar e acompanhado até à entrega.": "On demand, with no fixed catalog: each requirement is handled individually, validated before moving forward and followed through to delivery.",
    "Sim. A documentação e os processos alfandegários são tratados desde a fase de validação. Antes de avançar, confirmamos o que é necessário para o desembaraço no destino.": "Yes. Documentation and customs procedures are handled from the validation stage. Before moving forward, we confirm what clearance at the destination requires.",
    "Envie o requisito com especificações, quantidades, destino e prazo. Validamos a viabilidade e devolvemos uma proposta com etapas claras. O processo é: requisito → proposta → validação → execução.": "Send the requirement with specifications, quantities, destination and deadline. We validate feasibility and return a proposal with clear stages. The process is: requirement → proposal → validation → execution.",
    "Diagrama do fluxo do pedido: pedido, validação, proposta e planeamento em paralelo, execução": "Request flow diagram: request, validation, proposal and planning in parallel, execution",
    "Stands, eventos, fardamentos, sinalética e identidade visual, coordenados do briefing à entrega, com um único interlocutor e o prazo do evento como referência.": "Stands, events, uniforms, signage and visual identity, coordinated from briefing to delivery, with a single point of contact and the event date as the reference.",
    "Materiais impressos, sinalética e suportes de comunicação, da arte final à produção, com consistência entre todas as peças.": "Printed materials, signage and communication supports, from final artwork to production, with consistency across every piece.",
    "Stand Repsol: Ativação corporativa": "Repsol stand: Corporate activation",
    "Santa Casa da Misericórdia: Presença institucional": "Santa Casa da Misericórdia: Institutional presence",
    "Stand Repsol: ativação corporativa": "Repsol stand: corporate activation",
    "Santa Casa da Misericórdia: presença institucional": "Santa Casa da Misericórdia: institutional presence",
    "Diga-nos o objetivo, as peças e a data. Validamos o prazo e devolvemos proposta com etapas, para chegar pronto ao dia.": "Tell us the objective, the pieces and the date. We validate the deadline and return a proposal with stages, so it's ready on the day.",
    "Distribuidor certificado pela Infarmed. Indica o que precisa. Validamos cada item antes de qualquer proposta.": "Infarmed-certified distributor. Tell us what you need. We validate every item before any proposal.",
    "A ON4U é distribuidora certificada pela Infarmed, Autoridade Nacional do Medicamento e Produtos de Saúde, ao abrigo do certificado n.º 1866/DM/2023.": "ON4U is a distributor certified by Infarmed, the National Authority of Medicines and Health Products, under certificate no. 1866/DM/2023.",
    "Infarmed, Autoridade Nacional do Medicamento e Produtos de Saúde": "Infarmed, the National Authority of Medicines and Health Products",
    "Revemos cada item manualmente (requisitos e documentação) antes de seguir. É aqui que confirmamos que o que vai avançar está em conformidade.": "We review each item manually (requirements and documentation) before proceeding. This is where we confirm that what moves forward is compliant.",
    "Como a Operação Internacional está por trás do sourcing, conseguimos chegar a fornecedores fora do circuito habitual, mantendo a documentação e a conformidade como base.": "Because International Operations is behind the sourcing, we can reach suppliers outside the usual circuit, keeping documentation and compliance as the foundation.",
    ": a mesma máquina de validação, documentação e logística.": ": the same validation, documentation and logistics machine.",
    "Sim. A ON4U é distribuidora certificada pela Infarmed, Autoridade Nacional do Medicamento e Produtos de Saúde, ao abrigo do certificado n.º 1866/DM/2023. O certificado está disponível para consulta.": "Yes. ON4U is a distributor certified by Infarmed, the National Authority of Medicines and Health Products, under certificate no. 1866/DM/2023. The certificate is available for review.",
    "A validação é manual e feita item a item, antes da proposta. Revemos requisitos e documentação de cada item. Só avança o que está em conformidade.": "Validation is manual and done item by item, before the proposal. We review each item's requirements and documentation. Only what is compliant moves forward.",
    "Catálogo dedicado, suportado por parceiro especializado, com acesso direto e encaminhamento simplificado dos pedidos.": "A dedicated catalog, backed by a specialized partner, with direct access and simplified request routing.",
    "A divisão de Informática assenta num catálogo dedicado, mantido com um parceiro especializado em equipamento informático. O acesso é direto e o pedido é encaminhado de forma simplificada, com a identidade ON4U a garantir consistência.": "The IT division is built on a dedicated catalog, maintained with a partner specialized in IT equipment. Access is direct and requests are routed in a simplified way, with the ON4U identity ensuring consistency.",
    "Aceda ao catálogo do parceiro ou envie o requisito diretamente. Tratamos do encaminhamento.": "Access the partner's catalog or send your requirement directly. We handle the routing.",
    "ON4U, empresa B2B de fornecimento por pedido.": "ON4U, a B2B on-demand supply company.",
    "Sem catálogo fixo: cada necessidade é tratada individualmente, validada antes de avançar e executada com um único ponto de contacto até à entrega.": "No fixed catalog: each need is handled individually, validated before moving forward and carried out with a single point of contact through to delivery.",
    "Operamos em quatro divisões sobre o mesmo processo: Produção & Criatividade, Operação Internacional, Health & Care e Informática. A mesma máquina de sourcing, validação e logística serve as quatro: muda o que se entrega, não a forma como se trabalha.": "We operate four divisions on the same process: Production & Creative, International Operations, Health & Care and IT. The same sourcing, validation and logistics machine serves all four: what is delivered changes, how we work does not.",
    "3 projetos": "3 projects",
    "2 projetos": "2 projects",
    "1 projeto": "1 project",
    "Guiné-Bissau: Presença local & operação": "Guiné-Bissau: Local presence & operations",
    "Banco Central, São Tomé e Príncipe: Identidade visual": "Central Bank, São Tomé e Príncipe: Visual identity",
    "Equipamento especializado: Operação internacional": "Specialized equipment: International operations",
    "Guiné-Bissau: presença local e operação": "Guiné-Bissau: local presence and operations",
    "Banco Central de São Tomé e Príncipe: identidade visual": "Central Bank of São Tomé e Príncipe: visual identity",
    "Identidade visual e materiais corporativos, mockups": "Visual identity and corporate materials, mockups",
    "Equipamento especializado: operação internacional": "Specialized equipment: international operations",
    "Equipamento e fornecimento: operação internacional": "Equipment and supply: international operations",
    "Descreva o requisito: produto, serviço ou projeto.": "Describe the requirement: product, service or project.",
    "Mapa: ON4U, Núcleo Empresarial da Abrunheira, Rio de Mouro": "Map: ON4U, Núcleo Empresarial da Abrunheira, Rio de Mouro",
    "Quatro passos rápidos. Validamos a viabilidade e respondemos com os próximos passos, sem compromisso.": "Four quick steps. We validate feasibility and reply with the next steps, no commitment.",
    "Descreva o pedido: produto, serviço ou projeto.": "Describe the request: product, service or project.",
    "Fase 01": "Phase 01",
    "Fase 02": "Phase 02",
    "Fase 03": "Phase 03",
    "Fase 04": "Phase 04",
    "Fases do processo": "Process phases",
    "Passo 01": "Step 01",
    "Passo 02": "Step 02",
    "Passo 03": "Step 03",
    "Fornecemos produtos de saúde por pedido.": "We supply health products on demand.",
    "Em vez de um catálogo fixo, partimos do requisito: indica o que precisa e fazemos o sourcing da fonte adequada, com validação de conformidade antes da proposta.": "Instead of a fixed catalog, we start from the requirement: tell us what you need and we source it from the right supplier, with compliance validated before the proposal.",
    "Em resumo": "In short",
    "Sem catálogo fixo": "No fixed catalog",
    "Por pedido": "On demand",
    "Conformidade validada antes da proposta": "Compliance validated before the proposal",
    "Autoridade Nacional do Medicamento e Produtos de Saúde": "National Authority of Medicines and Health Products",
    "Certificado n.º 1866/DM/2023": "Certificate no. 1866/DM/2023",
    "Ver PDF": "View PDF",
    "Fornecemos produtos de saúde por pedido, sem catálogo fixo.": "We supply health products on demand, with no fixed catalog.",
    "Produtos de saúde": "Health products",
    "de catálogo": "from a catalog",
    "por pedido.": "on demand.",
    "Partimos do requisito e fazemos o sourcing da fonte adequada, com validação de conformidade antes da proposta.": "We start from the requirement and source it from the right supplier, with compliance validated before the proposal.",
    "Fora do circuito habitual": "Beyond the usual circuit",
    "Chegamos a fornecedores fora do circuito habitual através da nossa": "We reach suppliers beyond the usual circuit through our",
    ", com a documentação e a conformidade como base.": ", with documentation and compliance as the foundation.",
    "Catálogo do parceiro": "Partner catalog",
    "Enviar pedido": "Send request",
    "Encaminhado": "Routed",
    "Pelo catálogo": "Through the catalog",
    "Pelo requisito": "Through a requirement",
    "Acede ao catálogo": "Open the catalog",
    "O catálogo do parceiro, a partir desta página.": "The partner catalog, straight from this page.",
    "Escolhe o que precisa": "Choose what you need",
    "O pedido é encaminhado para a ON4U.": "Your request is routed to ON4U.",
    "Envia o requisito": "Send the requirement",
    "Diretamente, se preferir. Nós tratamos do encaminhamento.": "Directly, if you prefer. We take care of the routing.",
    "Um só interlocutor": "One point of contact",
    "A ON4U trata do encaminhamento e acompanha até à resposta.": "ON4U handles the routing and follows it through to the answer.",
    "Fora do catálogo": "Beyond the catalog",
    "projetos": "projects",
    "áreas": "areas",
    "Parceiros": "Partners",
    "Stand Repsol": "Repsol stand",
    "Ativação corporativa": "Corporate activation",
    "Presença institucional": "Institutional presence",
    "Presença local & operação": "Local presence & operations",
    "Banco Central de São Tomé e Príncipe": "Central Bank of São Tomé e Príncipe",
    "Identidade visual": "Visual identity",
    "Materiais corporativos": "Corporate materials",
    "Fardamentos & merchandising corporativo": "Corporate uniforms & merchandising",
    "Equipamento especializado": "Specialized equipment",
    "Operação internacional": "International operations",
    "Equipamento & fornecimento": "Equipment & supply",
    "Stand Repsol: Ativação corporativa": "Repsol stand: Corporate activation",
    "Santa Casa da Misericórdia: Presença institucional": "Santa Casa da Misericórdia: Institutional presence",
    "Guiné-Bissau: Presença local & operação": "Guiné-Bissau: Local presence & operations",
    "Banco Central de São Tomé e Príncipe: Identidade visual": "Central Bank of São Tomé e Príncipe: Visual identity",
    "Materiais corporativos: Identidade visual": "Corporate materials: Visual identity",
    "HBD: Fardamentos & merchandising corporativo": "HBD: Corporate uniforms & merchandising",
    "Equipamento especializado: Operação internacional": "Specialized equipment: International operations",
    "Equipamento & fornecimento: Operação internacional": "Equipment & supply: International operations",
    "Oficina": "Workshop",
    "Da oficina ao evento.": "From workshop to event.",
    "Cada estrutura é cortada, montada e acabada em oficina antes de seguir para o local.": "Every structure is cut, assembled and finished in the workshop before it goes on site.",
    "Placas": "Panels",
    "Corte": "Cutting",
    "Estrutura": "Frame",
    "Montagem": "Assembly",
    "Acabamento": "Finishing",
    "Pronto a seguir": "Ready to ship",
    "A carregar ON4U": "Loading ON4U",
    "Oficina, placas": "Workshop, panels",
    "Oficina, corte": "Workshop, cutting",
    "Oficina, estrutura": "Workshop, frame",
    "Oficina, montagem": "Workshop, assembly",
    "Oficina, acabamento": "Workshop, finishing",
    "Oficina, pronto a seguir": "Workshop, ready to ship",
    "Domino's Pizza": "Domino's Pizza",
    "Stand de marca": "Brand stand",
    "Espaço de marca em evento": "Brand space at an event",
    "Presença em evento": "Event presence",
    "Papelaria & estacionário": "Stationery",
    "Merchandising": "Merchandising",
    "TAAG": "TAAG",
    "Fardamentos & merchandising": "Uniforms & merchandising",
    "Fitas personalizadas": "Custom lanyards",
    "Pólos & chapéus": "Polo shirts & hats",
    "OMS São Tomé e Príncipe": "WHO São Tomé e Príncipe",
    "Merchandising institucional": "Institutional merchandising",
    "Equipamentos desportivos": "Sportswear kits",
    "Equipas & eventos particulares": "Teams & private events",
    "Equipamentos personalizados": "Custom kits",
    "Impressão & Sinalética": "Print & Signage",
    "Viaturas CD Agualva": "CD Agualva vehicles",
    "Decoração de viaturas": "Vehicle graphics",
    "Telas impressas": "Printed canvases",
    "4 projetos": "4 projects",
    "5 projetos": "5 projects",
    "8 projetos": "8 projects",
    "Domino's Pizza: Stand de marca": "Domino's Pizza: Brand stand",
    "Unitel: Stand de marca": "Unitel: Brand stand",
    "Royal Canin: Stand de marca": "Royal Canin: Brand stand",
    "Martini: Espaço de marca em evento": "Martini: Brand space at an event",
    "Made of Lisboa: Presença em evento": "Made of Lisboa: Event presence",
    "Materiais corporativos: Papelaria & estacionário": "Corporate materials: Stationery",
    "TAAG: Fardamentos & merchandising": "TAAG: Uniforms & merchandising",
    "Globalog: Fitas personalizadas": "Globalog: Custom lanyards",
    "OMALI: Pólos & chapéus": "OMALI: Polo shirts & hats",
    "OMS São Tomé e Príncipe: Merchandising institucional": "WHO São Tomé e Príncipe: Institutional merchandising",
    "Ecobank: Equipamentos desportivos": "Ecobank: Sportswear kits",
    "Equipas & eventos particulares: Equipamentos personalizados": "Teams & private events: Custom kits",
    "Viaturas CD Agualva: Decoração de viaturas": "CD Agualva vehicles: Vehicle graphics",
    "Telas impressas: LX Shisha Factory · TMC Logistics": "Printed canvases: LX Shisha Factory · TMC Logistics",

    // ── Catálogo (catalogo.html + catalogo.js) ──
    "Catálogo": "Catalogue",
    "Catálogo de equipamento informático.": "IT equipment catalogue.",
    "Escolha os artigos e as quantidades e envie o pedido. Respondemos com orçamento e prazo de entrega.": "Choose the items and quantities and send your request. We reply with a quote and delivery time.",
    "Milhares": "Thousands",
    "de artigos": "of items",
    "Mais de 160": "Over 160",
    "marcas": "brands",
    "Disponibilidade atualizada": "Availability updated",
    "diariamente": "daily",
    "artigos": "items",
    "artigo": "item",
    "Atualizado a": "Updated on",
    "Categorias e filtros": "Categories and filters",
    "Pesquisar": "Search",
    "Produto, marca ou referência": "Product, brand or part number",
    "Categorias": "Categories",
    "Todas as categorias": "All categories",
    "Marca": "Brand",
    "Todas as marcas": "All brands",
    "Disponibilidade": "Availability",
    "Disponível": "In stock",
    "Em reposição": "Restocking",
    "Por encomenda": "To order",
    "Previsão": "Expected",
    "Limpar filtros": "Clear filters",
    "A carregar o catálogo…": "Loading the catalogue…",
    "Ordenar": "Sort",
    "Nome (A–Z)": "Name (A–Z)",
    "Marca (A–Z)": "Brand (A–Z)",
    "Relevância": "Relevance",
    "Mais tipos": "More types",
    "Mostrar menos": "Show fewer",
    "Tudo": "All",
    "Adicionar": "Add",
    "No pedido": "In request",
    "Adicionado ao pedido": "Added to your request",
    "Nenhum artigo encontrado.": "No items found.",
    "Experimente outra pesquisa ou envie-nos o requisito diretamente.": "Try another search or send us your requirement directly.",
    "Não foi possível carregar o catálogo.": "The catalogue could not be loaded.",
    "Recarregue a página ou envie-nos o pedido diretamente.": "Reload the page or send us your request directly.",
    "Ver mais artigos": "Show more items",
    "Disponibilidade indicativa, confirmada no orçamento. Imagens meramente ilustrativas.": "Availability is indicative and confirmed in the quote. Images are for illustration only.",
    "Não encontra o que procura?": "Can't find what you need?",
    "Envie-nos o requisito. Procuramos o equipamento através da nossa operação internacional.": "Send us your requirement. We source the equipment through our international operation.",
    "Voltar a Informática": "Back to IT",
    "O seu pedido": "Your request",
    "Ajuste as quantidades. No passo seguinte indica destino, prazo e contacto.": "Adjust the quantities. In the next step you add destination, deadline and contact details.",
    "Ainda não adicionou artigos.": "You haven't added any items yet.",
    "Limpar pedido": "Clear request",
    "Limpar todos os artigos do pedido?": "Remove all items from the request?",
    "Continuar para o pedido": "Continue to request",
    "Remover": "Remove",
    "Quantidade": "Quantity",
    "Diminuir quantidade": "Decrease quantity",
    "Aumentar quantidade": "Increase quantity",
    "Adicionar ao pedido": "Add to request",
    "Características": "Specifications",
    "Categoria": "Category",
    "Embalagem": "Package",
    "Peso bruto": "Gross weight",
    "Página do fabricante": "Manufacturer page",
    "Os artigos que escolheu no catálogo já estão incluídos. Pode acrescentar observações.": "The items you picked in the catalogue are already included. You can add notes.",
    // catalogue categories (names identical in EN are omitted)
    "Acessórios": "Accessories",
    "Acessórios Mobile": "Mobile Accessories",
    "Acessórios Portáteis": "Laptop Accessories",
    "Áudio e Multimédia": "Audio & Multimedia",
    "Cabos": "Cables",
    "Computadores": "Computers",
    "Comunicações": "Communications",
    "Consumíveis": "Consumables",
    "Discos Rígidos": "Hard Drives",
    "Eletrodomésticos": "Home Appliances",
    "Energia": "Power",
    "Extensões Garantia": "Warranty Extensions",
    "Iluminação": "Lighting",
    "Impressoras": "Printers",
    "Integração": "Integration",
    "Malas de Transporte": "Carrying Cases",
    "Material Eléctrico": "Electrical Supplies",
    "Material Escritório": "Office Supplies",
    "Memórias": "Memory",
    "Mobilidade": "Mobility",
    "Monitores": "Monitors",
    "Multifunções": "Multifunction Printers",
    "POS (Ponto de Venda)": "POS (Point of Sale)",
    "Processadores": "Processors",
    "Quadros Interativos": "Interactive Whiteboards",
    "Ratos / Teclados": "Mice / Keyboards",
    "Segurança": "Security",
    "Servidores": "Servers",
    "Suportes": "Mounts",
    "Telemóveis": "Mobile Phones",
    "Videoprojetores": "Projectors",
    "Vigilância": "Surveillance",
    "Outros": "Other"
  };

  var origText = new WeakMap();   // text node -> original PT value
  var origAttr = new WeakMap();   // element  -> { attr: original PT value }
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  function textNodes() {
    if (!document.body) return [];
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || !norm(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        var tag = n.parentNode && n.parentNode.nodeName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var out = [], node;
    while ((node = walker.nextNode())) out.push(node);
    return out;
  }

  function toEN() {
    textNodes().forEach(function (n) {
      var en = DICT[norm(n.nodeValue)];
      if (!en) return;
      if (!origText.has(n)) origText.set(n, n.nodeValue);
      var lead = (n.nodeValue.match(/^\s*/) || [''])[0];
      var trail = (n.nodeValue.match(/\s*$/) || [''])[0];
      n.nodeValue = lead + en + trail;
    });
    Array.prototype.forEach.call(document.body.querySelectorAll('*'), function (el) {
      ATTRS.forEach(function (a) {
        if (!el.hasAttribute(a)) return;
        var en = DICT[norm(el.getAttribute(a))];
        if (!en) return;
        if (!origAttr.has(el)) origAttr.set(el, {});
        var store = origAttr.get(el);
        if (!(a in store)) store[a] = el.getAttribute(a);
        el.setAttribute(a, en);
      });
    });
    document.documentElement.lang = 'en';
  }

  function toPT() {
    textNodes().forEach(function (n) { if (origText.has(n)) n.nodeValue = origText.get(n); });
    Array.prototype.forEach.call(document.body.querySelectorAll('*'), function (el) {
      if (!origAttr.has(el)) return;
      var store = origAttr.get(el);
      for (var a in store) { if (Object.prototype.hasOwnProperty.call(store, a)) el.setAttribute(a, store[a]); }
    });
    document.documentElement.lang = 'pt-PT';
  }

  // Anything written into the DOM after load (a hint a module injects, a
  // label swapped on click, a counter) goes through DICT the same way while
  // EN is active, and records its PT so switching back still restores it.
  // Writes only happen when the value actually changes, so the observer
  // never feeds itself.
  function translateNode(n) {
    var en = DICT[norm(n.nodeValue || '')];
    if (!en) return;
    var lead = (n.nodeValue.match(/^\s*/) || [''])[0];
    var trail = (n.nodeValue.match(/\s*$/) || [''])[0];
    var next = lead + en + trail;
    if (n.nodeValue === next) return;
    if (!origText.has(n)) origText.set(n, n.nodeValue);
    n.nodeValue = next;
  }
  function translateAttrs(el) {
    if (el.nodeType !== 1) return;
    ATTRS.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var en = DICT[norm(el.getAttribute(a))];
      if (!en || el.getAttribute(a) === en) return;
      if (!origAttr.has(el)) origAttr.set(el, {});
      var store = origAttr.get(el);
      if (!(a in store)) store[a] = el.getAttribute(a);
      el.setAttribute(a, en);
    });
  }
  function translateTree(root) {
    if (root.nodeType === 3) { translateNode(root); return; }
    if (root.nodeType !== 1) return;
    var tag = root.nodeName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return;
    translateAttrs(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    var n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 3) translateNode(n); else translateAttrs(n);
    }
  }
  function watch() {
    if (!('MutationObserver' in window) || !document.body) return;
    new MutationObserver(function (records) {
      if (current() !== 'en') return;
      records.forEach(function (r) {
        if (r.type === 'characterData') translateNode(r.target);
        else if (r.type === 'attributes') translateAttrs(r.target);
        else Array.prototype.forEach.call(r.addedNodes, translateTree);
      });
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function current() { return localStorage.getItem(STORAGE) === 'en' ? 'en' : 'pt'; }
  function apply(lang) { if (lang === 'en') toEN(); else toPT(); }

  var FLAGS = {
    pt: '<svg viewBox="0 0 20 14" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"><rect width="20" height="14" fill="#da291c"/><rect width="8" height="14" fill="#046a38"/><circle cx="8" cy="7" r="2.5" fill="#ffcf00"/><circle cx="8" cy="7" r="1.15" fill="#fff"/><circle cx="8" cy="7" r="0.5" fill="#da291c"/></svg>',
    en: '<svg viewBox="0 0 20 14" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"><rect width="20" height="14" fill="#fff"/><g fill="#b22234"><rect width="20" height="1.08"/><rect y="2.15" width="20" height="1.08"/><rect y="4.31" width="20" height="1.08"/><rect y="6.46" width="20" height="1.08"/><rect y="8.62" width="20" height="1.08"/><rect y="10.77" width="20" height="1.08"/><rect y="12.92" width="20" height="1.08"/></g><rect width="8.4" height="7.54" fill="#3c3b6e"/></svg>'
  };
  var CHECK = '<svg class="lang-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  function refresh(lang) {
    var flag = document.getElementById('lang-btn-flag');
    var code = document.getElementById('lang-btn-code');
    if (flag) flag.innerHTML = FLAGS[lang];
    if (code) code.textContent = lang === 'en' ? 'EN' : 'PT';
    Array.prototype.forEach.call(document.querySelectorAll('.lang-opt'), function (o) {
      o.classList.toggle('is-current', o.getAttribute('data-lang') === lang);
    });
  }

  function buildSwitcher() {
    var actions = document.querySelector('.header-actions');
    if (!actions || document.getElementById('lang-switch')) return;
    var lang = current();
    var wrap = document.createElement('div');
    wrap.className = 'lang-switch';
    wrap.id = 'lang-switch';
    wrap.innerHTML =
      '<button class="lang-btn" id="lang-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Idioma / Language">' +
        '<span class="lang-flag" id="lang-btn-flag">' + FLAGS[lang] + '</span>' +
        '<span id="lang-btn-code">' + (lang === 'en' ? 'EN' : 'PT') + '</span>' +
        '<svg class="lang-chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 4 6 8 10 4"/></svg>' +
      '</button>' +
      '<div class="lang-menu" id="lang-menu" role="menu" hidden>' +
        '<button class="lang-opt" type="button" role="menuitem" data-lang="pt"><span class="lang-flag">' + FLAGS.pt + '</span>Português' + CHECK + '</button>' +
        '<button class="lang-opt" type="button" role="menuitem" data-lang="en"><span class="lang-flag">' + FLAGS.en + '</span>English' + CHECK + '</button>' +
      '</div>';
    var toggle = actions.querySelector('.theme-toggle');
    if (toggle) actions.insertBefore(wrap, toggle); else actions.appendChild(wrap);

    var btn = wrap.querySelector('#lang-btn');
    var menu = wrap.querySelector('#lang-menu');
    function setOpen(open) { menu.hidden = !open; btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    btn.addEventListener('click', function (e) { e.stopPropagation(); setOpen(menu.hidden); });
    Array.prototype.forEach.call(wrap.querySelectorAll('.lang-opt'), function (opt) {
      opt.addEventListener('click', function (e) {
        e.stopPropagation();
        var l = opt.getAttribute('data-lang');
        localStorage.setItem(STORAGE, l);
        apply(l);
        refresh(l);
        setOpen(false);
      });
    });
    document.addEventListener('click', function () { setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    refresh(lang);
  }

  // Translate a dynamically-generated string (used by page scripts that
  // write text at runtime, e.g. the pedido step counter).
  window.on4uTranslate = function (s) {
    if (current() !== 'en') return s;
    return DICT[norm(String(s))] || s;
  };

  function init() { buildSwitcher(); if (current() === 'en') apply('en'); watch(); }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); }
  else { init(); }
})();

/* ══════════════════════════════════════════════════════════════
   Living glass — proximity-aware 3D tilt + cursor spotlight.
   One pointer listener feeds one rAF loop. Every card reacts when
   the cursor enters a detection ZONE around it (not only on hover):
   it eases (lerps) toward a tilt / lift / glow that leans toward the
   pointer, so it feels alive and never teleports into position.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // .pg2-step is deliberately absent from both: the process steps are plain
  // cards — no cursor spotlight, no tilt, no motion of any kind.
  // importacao's hairline panels glow as whole frames; their cells and the
  // process rows stay flat (no tilt, no per-cell spotlight)
  var GLOW_SEL = '.dvc-tile, .pg2-node, .pg2-card, .pg2-faq details, #final-cta .reveal-up, .pg2-cta .pg2-reveal, .im-route-cell, .im-route-wide, .im-show-card, .im-pipe, .im-flow, .im-scope-frame';
  var TILT_SEL = '.dvc-tile, .pg2-node, .pg2-card, .pg2-pf, .pf-card';
  var ZONE = 120;      // px of detection margin around each card
  var MAXTILT = 6;     // deg
  var MAXLIFT = 8;     // px
  var EASE = 0.14;     // lerp factor toward target (higher = snappier)
  var px = -99999, py = -99999;
  var cards = [];
  var running = false;

  function collect() {
    Array.prototype.forEach.call(document.querySelectorAll(GLOW_SEL + ', ' + TILT_SEL), function (el) {
      if (el.dataset.living) return;
      el.dataset.living = '1';
      var spot = el.matches(GLOW_SEL);
      var tilt = !REDUCED && el.matches(TILT_SEL); // inner cards keep hover-tilt; route3d animates the wrapper
      if (spot) el.classList.add('glass-spot');
      if (tilt) el.classList.add('glass-tilt');
      cards.push({ el: el, spot: spot, tilt: tilt, rx: 0, ry: 0, lift: 0, glow: 0, mx: 50, my: 50 });
    });
  }

  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }
  function onMove(e) { px = e.clientX; py = e.clientY; kick(); }
  function onLeave() { px = -99999; py = -99999; kick(); }

  function loop() {
    var keep = false;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i], el = c.el, r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // shortest distance from cursor to the card's edges (0 when inside)
      var ddx = Math.max(r.left - px, 0, px - r.right);
      var ddy = Math.max(r.top - py, 0, py - r.bottom);
      var dist = Math.sqrt(ddx * ddx + ddy * ddy);
      var prox = dist <= 0 ? 1 : Math.max(0, 1 - dist / ZONE);   // 1 inside → 0 at ZONE edge
      // offset of cursor from card centre, normalised (leans out beyond the card)
      var ox = Math.max(-1.5, Math.min(1.5, (px - cx) / (r.width / 2)));
      var oy = Math.max(-1.5, Math.min(1.5, (py - cy) / (r.height / 2)));
      var tRX = -oy * MAXTILT * prox, tRY = ox * MAXTILT * prox;
      var tLift = -MAXLIFT * prox, tGlow = prox;
      var tmx = ((px - r.left) / r.width) * 100, tmy = ((py - r.top) / r.height) * 100;
      // ease current → target
      c.rx += (tRX - c.rx) * EASE;
      c.ry += (tRY - c.ry) * EASE;
      c.lift += (tLift - c.lift) * EASE;
      c.glow += (tGlow - c.glow) * EASE;
      if (prox > 0.001) { c.mx += (tmx - c.mx) * EASE; c.my += (tmy - c.my) * EASE; }
      if (c.tilt) {
        el.style.setProperty('--rx', c.rx.toFixed(2) + 'deg');
        el.style.setProperty('--ry', c.ry.toFixed(2) + 'deg');
        el.style.setProperty('--lift', c.lift.toFixed(2) + 'px');
      }
      if (c.spot) {
        el.style.setProperty('--glow', c.glow.toFixed(3));
        el.style.setProperty('--mx', c.mx.toFixed(1) + '%');
        el.style.setProperty('--my', c.my.toFixed(1) + '%');
      }
      if (prox > 0.001 || Math.abs(c.rx) > 0.02 || Math.abs(c.ry) > 0.02 || c.glow > 0.01 || Math.abs(c.lift) > 0.05) keep = true;
    }
    if (keep) requestAnimationFrame(loop); else running = false;
  }

  function start() {
    collect();
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onMove, { passive: true });
    window.addEventListener('blur', onLeave);
    document.documentElement.addEventListener('mouseleave', onLeave);
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); }
  else { start(); }
})();

/* ══════════════════════════════════════════════════════════════
   Cinematic service-hero engine.
   A [data-cine] section is a tall scroll runway with a sticky stage.
   Scroll progress p (0→1, eased) interpolates every [data-obj] from
   its data-from pose to its data-to pose (x/y px, s scale, rx/ry/rz
   deg, o opacity), reveals .cine-fade copy at data-at thresholds, and
   draws [data-draw] strokes via dashoffset. Pointer adds a small
   per-depth parallax. Reduced motion → everything settled (p=1).
   ══════════════════════════════════════════════════════════════ */
(function () {
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DEF = { x: 0, y: 0, s: 1, rx: 0, ry: 0, rz: 0, o: 1 };
  var sections = [], pmx = 0, pmy = 0, ticking = false;

  function parse(str) {
    var out = {};
    (str || '').split(',').forEach(function (kv) {
      var p = kv.split(':');
      if (p.length === 2) { var v = parseFloat(p[1]); if (isFinite(v)) out[p[0].trim()] = v; }
    });
    return out;
  }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }

  function collect() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-cine]'), function (sec) {
      var s = { el: sec, objs: [], fades: [], draws: [] };
      Array.prototype.forEach.call(sec.querySelectorAll('.cine-obj'), function (el) {
        s.objs.push({
          el: el,
          from: Object.assign({}, DEF, parse(el.getAttribute('data-from'))),
          to: Object.assign({}, DEF, parse(el.getAttribute('data-to'))),
          depth: parseFloat(el.getAttribute('data-depth') || '0.6')
        });
      });
      Array.prototype.forEach.call(sec.querySelectorAll('.cine-fade'), function (el) {
        s.fades.push({ el: el, at: parseFloat(el.getAttribute('data-at') || '0.1') });
      });
      Array.prototype.forEach.call(sec.querySelectorAll('[data-draw]'), function (el) {
        try {
          var len = el.getTotalLength();
          el.style.strokeDasharray = len;
          el.style.strokeDashoffset = len;
          s.draws.push({ el: el, len: len });
        } catch (e) { /* non-geometry element: skip */ }
      });
      sections.push(s);
    });
  }

  function update() {
    ticking = false;
    var vh = window.innerHeight;
    sections.forEach(function (s) {
      var r = s.el.getBoundingClientRect();
      var runway = r.height - vh;
      var p = (REDUCED || runway <= 0) ? 1 : Math.max(0, Math.min(1, -r.top / runway));
      var e = ease(p);
      s.el.style.setProperty('--p', p.toFixed(4));
      if (r.bottom < -80 || r.top > vh + 80) return; // section offscreen
      s.objs.forEach(function (o) {
        var v = {}, k;
        for (k in DEF) v[k] = o.from[k] + (o.to[k] - o.from[k]) * e;
        var x = v.x + pmx * o.depth * 30, y = v.y + pmy * o.depth * 19;
        o.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' +
          ' rotateX(' + v.rx.toFixed(1) + 'deg) rotateY(' + v.ry.toFixed(1) + 'deg) rotateZ(' + v.rz.toFixed(1) + 'deg)' +
          ' scale(' + Math.max(0.01, v.s).toFixed(3) + ')';
        o.el.style.opacity = Math.max(0, Math.min(1, v.o)).toFixed(3);
      });
      s.fades.forEach(function (f) { if (e >= f.at) f.el.classList.add('is-in'); });
      s.draws.forEach(function (d) { d.el.style.strokeDashoffset = (d.len * (1 - e)).toFixed(1); });
    });
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  function start() {
    collect();
    if (!sections.length) return;
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req, { passive: true });
    if (!REDUCED) {
      window.addEventListener('pointermove', function (ev) {
        pmx = (ev.clientX / window.innerWidth - 0.5) * 2;
        pmy = (ev.clientY / window.innerHeight - 0.5) * 2;
        req();
      }, { passive: true });
    }
    // If the visitor lingers without scrolling, stage the copy in anyway.
    setTimeout(function () {
      sections.forEach(function (s) { s.fades.forEach(function (f) { f.el.classList.add('is-in'); }); });
    }, 1900);
    update();
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); }
  else { start(); }
})();

/* ──────────────────────────────────────────────────────────────
   3D "route" reveal — cards sweep in from depth along a curved,
   staggered arc as their section scroll-scrubs into view, then
   release to the hover-tilt once settled. Applied to any element
   with class .route3d; its direct children are the items.
   Skipped for reduced-motion (items shown flat).
   ────────────────────────────────────────────────────────────── */
(function () {
  var mq = window.matchMedia;
  var REDUCE = mq && mq("(prefers-reduced-motion: reduce)").matches;
  var RAD = 57.29578;
  function smooth(t) { return t * t * (3 - 2 * t); } // soft start + soft landing, visible mid-motion
  // per-variant stagger between items in a row (rows also stagger by position)
  var STAG = { wings: 0.09, deck: 0.14, rise: 0.1, flip: 0.1 };

  // Each variant maps entry progress e (0 → 1) to a transform. Distinct motions
  // so different sections don't feel copy-pasted.
  function variantTransform(variant, e, side, tS, rS) {
    var q = 1 - e, phi, tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0;
    if (variant === "deck") {            // dealt in from one side along a single arc
      phi = q * 1.15;
      tx = Math.sin(phi) * 540; tz = -(1 - Math.cos(phi)) * 640; ty = -(1 - Math.cos(phi)) * 24;
      rx = q * 5; ry = -(phi * RAD) * 0.5; rz = q * -4;
    } else if (variant === "rise") {     // rise up from below with a forward tilt
      ty = q * 150; tz = -q * 240; rx = q * 26;
    } else if (variant === "flip") {     // flip up on the X axis out of depth
      ty = q * 26; tz = -q * 440; rx = q * -74;
    } else {                             // wings — columns swing in from their own side
      phi = q * 1.3;
      tx = side * Math.sin(phi) * 330; tz = -(1 - Math.cos(phi)) * 820; ty = -(1 - Math.cos(phi)) * 60;
      rx = q * 16; ry = -side * (phi * RAD) * 0.72; rz = side * q * -3;
    }
    // tS/rS scale the motion down on small screens (gentler on mobile)
    return "translate3d(" + (tx * tS).toFixed(1) + "px," + (ty * tS).toFixed(1) + "px," + (tz * tS).toFixed(1) + "px) rotateX(" +
      (rx * rS).toFixed(2) + "deg) rotateY(" + (ry * rS).toFixed(2) + "deg) rotateZ(" + (rz * rS).toFixed(2) + "deg)";
  }

  // Wrappers own their `transform` outright. List items publish the reveal as
  // --r3d instead, so the stylesheet can fold the hover-tilt into the same
  // transform chain (see .route3d > li.r3d-tilt).
  function setPose(g, item, value) {
    if (!g.__list) { item.style.transform = value || ""; return; }
    if (value) item.style.setProperty("--r3d", value);
    else item.style.removeProperty("--r3d");
  }

  function init() {
    var groups = [].slice.call(document.querySelectorAll(".route3d"));
    if (!groups.length) return;

    groups.forEach(function (g) {
      g.__variant = g.getAttribute("data-r3d") || "wings";
      var isList = g.tagName === "OL" || g.tagName === "UL";
      g.__list = isList;
      var kids = [].slice.call(g.children);
      if (isList) {
        // <li> can't hold a <div> wrapper cleanly → animate the li directly.
        // glass-tilt sets `transform` with !important, which would clobber the
        // reveal, so swap it for r3d-tilt: the reveal writes --r3d, the
        // living-glass loop keeps writing --rx/--ry/--lift, and CSS composes
        // both into one chain. That's what lets a list card still "release to
        // the hover-tilt once settled" instead of going dead after the reveal.
        kids.forEach(function (li) {
          li.classList.remove("glass-tilt");
          li.classList.add("r3d-tilt");
          li.style.willChange = "transform, opacity";
        });
      } else {
        // wrap each child so the reveal animates the wrapper while the inner
        // card keeps its own hover-tilt (the two never fight over `transform`).
        kids.forEach(function (child) {
          if (!child.classList.contains("route3d-item")) {
            var w = document.createElement("div");
            w.className = "route3d-item";
            g.insertBefore(w, child);
            w.appendChild(child);
          }
        });
        [].slice.call(g.children).forEach(function (w) { w.style.willChange = "transform, opacity"; });
      }
    });

    if (REDUCE) {
      groups.forEach(function (g) {
        [].slice.call(g.children).forEach(function (c) {
          c.style.opacity = "1";
          // list cards keep their stylesheet transform (the rail's resting fan
          // is a static pose, not motion); wrappers flatten outright
          if (!g.__list) c.style.transform = "none";
        });
      });
      return;
    }

    var ticking = false;
    function frame() {
      ticking = false;
      var vh = window.innerHeight;
      var mob = window.innerWidth < 640;          // gentler 3D on phones
      var tS = mob ? 0.5 : 1, rS = mob ? 0.62 : 1;
      for (var gi = 0; gi < groups.length; gi++) {
        var g = groups[gi];
        var items = g.children, N = items.length;
        var variant = g.__variant, stag = STAG[variant] || 0.06;
        var gRect = g.getBoundingClientRect();   // group is untransformed — stable
        var gMid = g.clientWidth / 2;
        for (var i = 0; i < N; i++) {
          var item = items[i];
          // progress from the item's OWN layout position (offsetTop is stable
          // under transforms). Starts the moment the card enters the viewport
          // (so the whole motion happens on-screen) and settles quickly, once
          // its top clears ~two-thirds of the viewport — fully done well
          // before the visitor's reading zone.
          var cardTop = gRect.top + item.offsetTop;
          var pPos = (1.0 * vh - cardTop) / (0.32 * vh);
          pPos = pPos < 0 ? 0 : pPos > 1 ? 1 : pPos;
          var denom = 1 - i * stag; if (denom < 0.4) denom = 0.4;
          var p = (pPos - i * stag) / denom;
          p = p < 0 ? 0 : p > 1 ? 1 : p;
          if (p >= 0.999) {
            if (item.__r3d !== "set") { setPose(g, item, ""); item.style.opacity = ""; item.__r3d = "set"; }
            continue;
          }
          item.__r3d = "anim";
          var e = smooth(p);
          var side = (item.offsetLeft + item.offsetWidth / 2) < gMid ? -1 : 1;
          setPose(g, item, variantTransform(variant, e, side, tS, rS));
          var op = e * 1.7; if (op > 1) op = 1;
          item.style.opacity = op.toFixed(3);
        }
      }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    frame();
  }
  if (document.readyState !== "loading") init();
  else document.addEventListener("DOMContentLoaded", init);
})();

/* ──────────────────────────────────────────────────────────────
   Service visual cards (.svc-vcard) — touch devices have no hover,
   so the card's interactive state plays via .is-live when the card
   is mostly in view (and rewinds when it leaves, so it can replay).
   ────────────────────────────────────────────────────────────── */
(function () {
  var cards = document.querySelectorAll(".svc-vcard");
  if (!cards.length) return;
  if (!window.matchMedia("(hover: none)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) {
    [].forEach.call(cards, function (c) { c.classList.add("is-live"); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      e.target.classList.toggle("is-live", e.intersectionRatio >= 0.55);
    });
  }, { threshold: [0.1, 0.55] });
  [].forEach.call(cards, function (c) { io.observe(c); });
})();

/* ══════════════════════════════════════════════════════════════
   Location cards (importacao presence route). A card opens to draw its
   coastline in orange, drop the pin (Portugal) and unfold its copy.
   One open at a time. Button and affordances are injected so the
   markup stays plain copy for anyone without JS.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var cells = [].slice.call(document.querySelectorAll(".im-route-cell[data-map]"));
  if (!cells.length) return;

  function setOpen(cell, open) {
    cell.classList.toggle("is-open", open);
    cell.querySelector(".im-route-hit").setAttribute("aria-expanded", open ? "true" : "false");
    cell.querySelector(".im-route-hint").textContent = open ? "Fechar" : "Ver detalhe";
  }

  cells.forEach(function (cell) {
    var hint = document.createElement("span");
    hint.className = "im-route-hint";
    hint.setAttribute("aria-hidden", "true");
    hint.textContent = "Ver detalhe";
    var more = document.createElement("span");
    more.className = "im-route-more";
    more.setAttribute("aria-hidden", "true");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "im-route-hit";
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = '<span class="im-sr">Ver detalhe: ' + (cell.getAttribute("data-map") || "") + "</span>";
    var cta = document.createElement("span");
    cta.className = "im-route-cta";
    cta.appendChild(hint);
    cta.appendChild(more);
    var foot = document.createElement("div");
    foot.className = "im-route-foot";
    var tag = cell.querySelector(".im-tag");
    if (tag) foot.appendChild(tag);
    foot.appendChild(cta);
    cell.appendChild(foot);
    cell.appendChild(btn);
    btn.addEventListener("click", function () {
      var willOpen = !cell.classList.contains("is-open");
      cells.forEach(function (c) { setOpen(c, false); });
      if (willOpen) setOpen(cell, true);
    });
  });
})();

/* ══════════════════════════════════════════════════════════════
   Transport showcase (importacao #network). One stage, three modes:
   the island switches mode, the columns trade sides (FLIP), the old
   icon and copy leave, the new ones enter and the profile markers
   glide. Reduced motion: the CSS keeps only cross-fades and the FLIP
   is skipped. The 3D icon follows the pointer on fine-pointer devices.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var root = document.querySelector("[data-show]");
  if (!root) return;
  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var tabs = [].slice.call(root.querySelectorAll("[data-mode-tab]"));
  var panels = [].slice.call(root.querySelectorAll("[data-mode-panel]"));
  var icons = [].slice.call(root.querySelectorAll("[data-mode-icon]"));
  var scales = [].slice.call(root.querySelectorAll("[data-scale]"));
  var stage = root.querySelector(".im-show-stage");
  var copy = root.querySelector(".im-show-copy");
  var thumb = root.querySelector(".im-show-thumb");
  var OUT = REDUCED ? 150 : 200;   // how long the leaving copy/icon take (mirrors the CSS)
  var current = root.getAttribute("data-mode");
  var busy = false;

  function byMode(list, attr, mode) {
    for (var i = 0; i < list.length; i++) if (list[i].getAttribute(attr) === mode) return list[i];
    return null;
  }

  function selectTab(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    if (thumb) thumb.style.setProperty("--i", tabs.indexOf(tab));
  }

  function applyProfile(tab) {
    scales.forEach(function (s) {
      var key = s.getAttribute("data-scale");
      s.style.setProperty("--lvl", tab.getAttribute("data-" + key) || "1");
      var v = s.querySelector("[data-scale-value]");
      if (v) v.textContent = tab.getAttribute("data-" + key + "-label") || "";
    });
  }

  // FLIP: measure, swap sides, measure again, play the difference away
  function tradeSides(fn) {
    if (REDUCED) { fn(); return; }
    var els = [stage, copy];
    var before = els.map(function (el) { return el.getBoundingClientRect(); });
    fn();
    els.forEach(function (el, i) {
      var after = el.getBoundingClientRect();
      var dx = before[i].left - after.left, dy = before[i].top - after.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.style.transition = "none";
      el.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
      void el.offsetWidth;
      el.style.transition = "transform 780ms cubic-bezier(0.2, 0.8, 0.2, 1)";
      el.style.transform = "";
      el.addEventListener("transitionend", function done() {
        el.style.transition = "";
        el.removeEventListener("transitionend", done);
      });
    });
  }

  function show(mode) {
    if (busy || mode === current) return;
    var tab = byMode(tabs, "data-mode-tab", mode);
    if (!tab) return;
    busy = true;
    selectTab(tab);
    var oldPanel = byMode(panels, "data-mode-panel", current), newPanel = byMode(panels, "data-mode-panel", mode);
    var oldIcon = byMode(icons, "data-mode-icon", current), newIcon = byMode(icons, "data-mode-icon", mode);
    if (oldPanel) oldPanel.classList.add("is-leaving");
    if (oldIcon) oldIcon.classList.add("is-leaving");
    setTimeout(function () {
      if (oldPanel) oldPanel.classList.remove("is-active", "is-leaving");
      if (oldIcon) oldIcon.classList.remove("is-active", "is-leaving");
      tradeSides(function () {
        root.setAttribute("data-mode", mode);
        root.setAttribute("data-side", tab.getAttribute("data-side") || "left");
        applyProfile(tab);
        if (newPanel) newPanel.classList.add("is-active");
        if (newIcon) newIcon.classList.add("is-active");
      });
      current = mode;
      busy = false;
    }, OUT);
  }

  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () { show(tab.getAttribute("data-mode-tab")); });
    tab.addEventListener("keydown", function (e) {
      var i = tabs.indexOf(tab), n = tabs.length, j = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (i + 1) % n;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (i - 1 + n) % n;
      else if (e.key === "Home") j = 0;
      else if (e.key === "End") j = n - 1;
      if (j < 0) return;
      e.preventDefault();
      tabs[j].focus();
      show(tabs[j].getAttribute("data-mode-tab"));
    });
  });

  // pointer tilt on the 3D icon (fine pointers, motion allowed)
  if (!REDUCED && stage && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var disc = root.querySelector(".im-show-disc");
    var rx = 0, ry = 0, tx = 0, ty = 0, raf = 0;
    var tick = function () {
      rx += (tx - rx) * 0.12; ry += (ty - ry) * 0.12;
      disc.style.setProperty("--tx", rx.toFixed(2) + "deg");
      disc.style.setProperty("--ty", ry.toFixed(2) + "deg");
      raf = (Math.abs(tx - rx) > 0.05 || Math.abs(ty - ry) > 0.05) ? requestAnimationFrame(tick) : 0;
    };
    var kick = function () { if (!raf) raf = requestAnimationFrame(tick); };
    stage.addEventListener("pointermove", function (e) {
      var r = disc.getBoundingClientRect();
      var ox = (e.clientX - r.left) / r.width - 0.5, oy = (e.clientY - r.top) / r.height - 0.5;
      tx = -oy * 20; ty = ox * 24; kick();
    }, { passive: true });
    stage.addEventListener("pointerleave", function () { tx = 0; ty = 0; kick(); });
  }
})();

/* ══════════════════════════════════════════════════════════════
   Scope ledger (importacao #coordenamos). Six areas, one active at a
   time: its line opens its description, the stage shows its object and
   the rail fills. Wide, tall viewports pin the section and the runway
   picks the area, with a short rest at each end (a click on a line
   jumps to it). Elsewhere the line nearest the reading position leads:
   mid-viewport, or just under the sticky stage on narrow screens, and a
   hovered line takes over until the next scroll. The stage repeats what
   the lines say, so it is aria-hidden and nothing is pointer-only.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var root = document.querySelector("[data-scope]");
  if (!root) return;
  var sec = root.closest(".sc-sec");
  var run = root.closest(".im-scope-run");
  var pin = root.closest(".im-scope-pin");
  var list = root.querySelector(".im-scope-list");
  var rows = [].slice.call(root.querySelectorAll("[data-scope-item]"));
  var icos = [].slice.call(root.querySelectorAll("[data-scope-ico]"));
  var segs = [].slice.call(root.querySelectorAll(".im-scope-rail i"));
  var label = root.querySelector("[data-scope-label]");
  var stage = root.querySelector(".im-scope-stage");
  var N = rows.length;
  if (!N || !list) return;
  // must match the CSS that pins .im-scope-pin
  var pinned = window.matchMedia("(min-width: 900px) and (min-height: 700px)");
  var narrow = window.matchMedia("(max-width: 820px)");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var REST_IN = 0.08, REST_OUT = 0.1;
  var cur = -1, ticking = false;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  if (sec) sec.classList.add("is-live");

  // an open description always takes the height of the longest one, so
  // the list keeps one height whichever line is open
  function measure() {
    var h = 0;
    rows.forEach(function (r) { var d = r.querySelector("p"); if (d) h = Math.max(h, d.scrollHeight); });
    list.style.setProperty("--sc-desc", h + "px");
  }
  function pick(k) {
    if (k === cur || !rows[k]) return;
    cur = k;
    var row = rows[k];
    var id = row.getAttribute("data-scope-item");
    var num = row.querySelector(".im-scope-num").textContent;
    var title = row.getAttribute("data-short") || row.querySelector("h3").textContent;
    rows.forEach(function (r, i) { r.classList.toggle("is-on", i === k); });
    icos.forEach(function (ic) { ic.classList.toggle("is-on", ic.getAttribute("data-scope-ico") === id); });
    if (label) label.innerHTML = "<b>" + num + "</b> \u00b7 <span>" + title + "</span>";
  }
  function runway() {
    return { len: run.clientHeight - pin.offsetHeight, stick: parseFloat(getComputedStyle(pin).top) || 0 };
  }
  function paint() {
    ticking = false;
    if (pinned.matches && run && pin) {
      var w = runway();
      var raw = w.len > 1 ? (w.stick - run.getBoundingClientRect().top) / w.len : 1;
      var x = clamp((raw - REST_IN) / (1 - REST_IN - REST_OUT)) * N;
      segs.forEach(function (sg, i) { sg.style.setProperty("--s", clamp(x - i).toFixed(3)); });
      pick(Math.min(N - 1, Math.floor(x)));
      return;
    }
    var mark;
    if (narrow.matches && stage) { var sb = stage.getBoundingClientRect().bottom; mark = sb + (window.innerHeight - sb) * 0.35; }
    else mark = window.innerHeight * 0.5;
    var best = 0, bestD = Infinity;
    rows.forEach(function (r, i) {
      var b = r.getBoundingClientRect();
      var d = Math.abs(b.top + b.height / 2 - mark);
      if (d < bestD) { bestD = d; best = i; }
    });
    segs.forEach(function (sg, i) { sg.style.setProperty("--s", i <= best ? "1" : "0"); });
    pick(best);
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
  function relayout() { measure(); ask(); }

  rows.forEach(function (row, i) {
    row.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse" && !pinned.matches) pick(i); });
    row.addEventListener("click", function () {
      if (!(pinned.matches && run && pin)) { pick(i); return; }
      var w = runway();
      var raw = REST_IN + ((i + 0.5) / N) * (1 - REST_IN - REST_OUT);
      window.scrollTo({ top: Math.round(run.getBoundingClientRect().top + window.scrollY - w.stick + raw * w.len), behavior: reduced.matches ? "auto" : "smooth" });
    });
  });
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", relayout, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(list);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  relayout();

  // pointer tilt on the object (fine pointers, motion allowed)
  var obj = root.querySelector("[data-scope-tilt]");
  if (obj && !reduced.matches && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var rx = 0, ry = 0, tx = 0, ty = 0, raf = 0;
    var tick = function () {
      rx += (tx - rx) * 0.12; ry += (ty - ry) * 0.12;
      obj.style.setProperty("--tx", rx.toFixed(2) + "deg");
      obj.style.setProperty("--ty", ry.toFixed(2) + "deg");
      raf = (Math.abs(tx - rx) > 0.05 || Math.abs(ty - ry) > 0.05) ? requestAnimationFrame(tick) : 0;
    };
    var kick = function () { if (!raf) raf = requestAnimationFrame(tick); };
    obj.addEventListener("pointermove", function (e) {
      var r = obj.getBoundingClientRect();
      tx = -((e.clientY - r.top) / r.height - 0.5) * 20;
      ty = ((e.clientX - r.left) / r.width - 0.5) * 24;
      kick();
    }, { passive: true });
    obj.addEventListener("pointerleave", function () { tx = 0; ty = 0; kick(); });
  }
})();

/* ══════════════════════════════════════════════════════════════
   Health & Care. The certificate shield follows the pointer (fine
   pointers, motion allowed). The heartbeat: a hot head runs along the
   trace as you scroll; wide, tall viewports pin the frame and the
   runway drives it, narrow or short ones stack and the frame's position
   in the viewport drives it. Each step lights when the head reaches it.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // certificate spotlight: the shield powers up as its section arrives.
  // --ignite runs 0 to 1 while the stage travels from the bottom of the
  // viewport to a little above the middle; CSS glow and the 3D scene read it.
  var spot = document.querySelector("[data-spot]");
  var spotStage = spot && spot.querySelector("[data-spot-stage]");
  if (spot && spotStage) {
    var spotTick = false, spotLast = -1;
    var spotPaint = function () {
      spotTick = false;
      var r = spotStage.getBoundingClientRect(), vh = window.innerHeight;
      var v = (vh - r.top) / (vh * 0.55 + r.height * 0.25);
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      v = Math.round(v * 1000) / 1000;
      if (v === spotLast) return;
      spotLast = v;
      spot.style.setProperty("--ignite", v);
    };
    var spotAsk = function () { if (!spotTick) { spotTick = true; requestAnimationFrame(spotPaint); } };
    window.addEventListener("scroll", spotAsk, { passive: true });
    window.addEventListener("resize", spotAsk, { passive: true });
    spotPaint();
  }
  var shield = document.querySelector("[data-shield-tilt]");
  if (shield && !REDUCED && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var stageEl = shield.closest("[data-spot-stage]") || shield;
    var rx = 0, ry = 0, tx = 0, ty = 0, raf = 0;
    var tilt = function () {
      rx += (tx - rx) * 0.12; ry += (ty - ry) * 0.12;
      shield.style.setProperty("--tx", rx.toFixed(2) + "deg");
      shield.style.setProperty("--ty", ry.toFixed(2) + "deg");
      raf = (Math.abs(tx - rx) > 0.05 || Math.abs(ty - ry) > 0.05) ? requestAnimationFrame(tilt) : 0;
    };
    var nudge = function () { if (!raf) raf = requestAnimationFrame(tilt); };
    stageEl.addEventListener("pointermove", function (e) {
      var r = stageEl.getBoundingClientRect();
      tx = -((e.clientY - r.top) / r.height - 0.5) * 22;
      ty = ((e.clientX - r.left) / r.width - 0.5) * 26;
      nudge();
    }, { passive: true });
    stageEl.addEventListener("pointerleave", function () { tx = 0; ty = 0; nudge(); });
  }

  var ecg = document.querySelector("[data-ecg]");
  if (!ecg) return;
  var section = ecg.closest(".hc-ecg-section");
  var lives = [].slice.call(ecg.querySelectorAll("[data-ecg-live]"));
  var head = ecg.querySelector("[data-ecg-head]");
  var nodes = [].slice.call(ecg.querySelectorAll(".hc-ecg-node"));
  var steps = [].slice.call(ecg.querySelectorAll(".hc-ecg-step"));
  var stage = ecg.querySelector(".hc-ecg-stage");
  if (!lives.length || !stage || !section) return;
  var path = lives[0];
  var total = path.getTotalLength();
  var stacked = window.matchMedia("(max-width: 899px), (max-height: 859px)");

  // each step's share of the path: the fraction of length at its x
  function fracAt(x) {
    var lo = 0, hi = total;
    for (var i = 0; i < 24; i++) { var mid = (lo + hi) / 2; if (path.getPointAtLength(mid).x < x) lo = mid; else hi = mid; }
    return lo / total;
  }
  var beats = nodes.map(function (n) { return fracAt(+n.getAttribute("data-x")); });
  var ticking = false, last = -1;

  function progress() {
    if (stacked.matches) {
      var r = stage.getBoundingClientRect(), vh = window.innerHeight;
      return (vh * 0.9 - r.top) / (vh * 0.6);
    }
    var top = section.getBoundingClientRect().top + window.scrollY;
    var run = Math.max(1, section.offsetHeight - window.innerHeight);
    return (window.scrollY - top) / run;
  }

  function paint() {
    ticking = false;
    var p = progress();
    p = p < 0 ? 0 : p > 1 ? 1 : p;
    if (p === last) return;
    last = p;
    lives.forEach(function (l) { l.style.strokeDashoffset = (1 - p).toFixed(4); });
    ecg.classList.toggle("is-live", p > 0);
    if (head) { var pt = path.getPointAtLength(total * p); head.setAttribute("transform", "translate(" + pt.x.toFixed(1) + " " + pt.y.toFixed(1) + ")"); }
    nodes.forEach(function (n, i) { n.classList.toggle("is-lit", p >= beats[i] - 0.004); });
    steps.forEach(function (s, i) { s.classList.toggle("is-lit", p >= beats[i] - 0.004); });
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", ask, { passive: true });
  paint();
})();

/* ══════════════════════════════════════════════════════════════
   Process flowchart (importacao #process).
   The diagram has no marker: its own lines and nodes colour themselves
   as you scroll. Each SVG carries its axis, the span the flow covers and
   where every phase starts and ends; one continuous progress value moves
   a feathered mask edge along that axis (left to right on the wide
   diagram, top to bottom on the stacked one), fades each node's glow in
   as the edge crosses it, and names the phase from the furthest node the
   edge has entered. Wide, tall viewports pin the wrap and the runway
   drives progress; the island jumps to the scroll position where that
   phase's node is fully lit. Narrow or short viewports stack: the stage's
   position in the viewport drives the colour and the caption nearest the
   viewport centre leads.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var root = document.querySelector("[data-flow]");
  if (!root) return;
  var section = root.closest(".im-flow-section");
  var stage = root.querySelector(".im-flow-stage");
  var caps = [].slice.call(root.querySelectorAll(".im-flow-cap"));
  var tabs = [].slice.call(document.querySelectorAll("[data-flow-tab]"));
  var thumb = document.querySelector("[data-flow-thumb]");
  if (!section || !stage || !caps.length) return;

  var FEATHER = 16;
  var nums = function (el, attr) { return (el.getAttribute(attr) || "").split(",").map(Number); };
  var diagrams = [].slice.call(root.querySelectorAll("[data-flow-svg]")).map(function (svg) {
    var range = nums(svg, "data-range");
    return {
      svg: svg,
      axis: svg.getAttribute("data-axis"),
      a: range[0], b: range[1],
      starts: nums(svg, "data-starts"),
      ends: nums(svg, "data-ends"),
      wipe: svg.querySelector("[data-wipe]"),
      glows: [].slice.call(svg.querySelectorAll("[data-span]")).map(function (g) {
        var span = nums(g, "data-span");
        return { el: g, a: span[0], b: span[1] };
      })
    };
  });
  var stacked = window.matchMedia("(max-width: 899px), (max-height: 859px)");
  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var current = 0, ticking = false, lastP = -1, lastMode = null;

  function setPhase(n) {
    if (n === current) return;
    current = n;
    caps.forEach(function (c) { c.classList.toggle("is-active", +c.getAttribute("data-phase") === n); });
    tabs.forEach(function (t) {
      var on = +t.getAttribute("data-flow-tab") === n;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    if (thumb) thumb.style.setProperty("--i", n - 1);
  }

  // the edge travels from the flow's start to just past its end, so p = 1
  // leaves the last node completely lit
  function edgeAt(d, p) { return d.a + p * (d.b - d.a + FEATHER); }

  function paintDiagram(d, p) {
    var edge = edgeAt(d, p), from = edge - FEATHER;
    if (d.wipe) {
      d.wipe.setAttribute(d.axis === "y" ? "y1" : "x1", from.toFixed(2));
      d.wipe.setAttribute(d.axis === "y" ? "y2" : "x2", edge.toFixed(2));
    }
    d.glows.forEach(function (g) {
      var f = (from - g.a) / (g.b - g.a);
      g.el.style.opacity = (f <= 0 ? 0 : f >= 1 ? 1 : f).toFixed(3);
    });
    var n = 1;
    d.starts.forEach(function (st, i) { if (edge - FEATHER / 2 > st) n = i + 1; });
    return n;
  }

  function shown() {
    for (var i = 0; i < diagrams.length; i++) if (diagrams[i].svg.getBoundingClientRect().width > 0) return diagrams[i];
    return diagrams[0];
  }

  function runway() {
    var top = section.getBoundingClientRect().top + window.scrollY;
    return { top: top, run: Math.max(1, section.offsetHeight - window.innerHeight) };
  }

  function frame() {
    ticking = false;
    var p, mode = stacked.matches ? "stack" : "pin";
    if (mode === "stack") {
      var r = stage.getBoundingClientRect(), vh = window.innerHeight;
      p = (vh * 0.8 - r.top) / (vh * 0.4 + r.height);
    } else {
      var rw = runway();
      p = (window.scrollY - rw.top) / rw.run;
    }
    p = p < 0 ? 0 : p > 1 ? 1 : p;
    if (p === lastP && mode === lastMode) return;
    lastP = p; lastMode = mode;
    var d = shown(), phase = 1;
    diagrams.forEach(function (x) { var n = paintDiagram(x, p); if (x === d) phase = n; });
    if (mode === "stack") {
      var mid = window.innerHeight * 0.45, best = 1, bestD = Infinity;
      caps.forEach(function (c) {
        var cr = c.getBoundingClientRect();
        var dist = Math.abs((cr.top + cr.height / 2) - mid);
        if (dist < bestD) { bestD = dist; best = +c.getAttribute("data-phase"); }
      });
      setPhase(best);
    } else {
      setPhase(phase);
    }
  }
  function kick() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }

  // island: when pinned, scroll to where the phase's node has just been
  // fully coloured; otherwise just switch the caption
  function jump(n) {
    if (stacked.matches) { setPhase(n); return; }
    var d = shown(), rw = runway();
    var end = d.ends[n - 1];
    var p = (end + FEATHER - d.a) / (d.b - d.a + FEATHER) + 0.01;
    p = p > 1 ? 1 : p;
    window.scrollTo({ top: Math.round(rw.top + rw.run * p), behavior: REDUCED ? "auto" : "smooth" });
  }
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () { jump(+tab.getAttribute("data-flow-tab")); });
    tab.addEventListener("keydown", function (e) {
      var i = tabs.indexOf(tab), n = tabs.length, k = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") k = (i + 1) % n;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") k = (i - 1 + n) % n;
      else if (e.key === "Home") k = 0;
      else if (e.key === "End") k = n - 1;
      if (k < 0) return;
      e.preventDefault();
      tabs[k].focus();
      jump(+tabs[k].getAttribute("data-flow-tab"));
    });
  });
  caps.forEach(function (c) {
    c.addEventListener("click", function () { if (stacked.matches) setPhase(+c.getAttribute("data-phase")); });
  });
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick, { passive: true });
  setPhase(1);
  kick();
})();

/* ══════════════════════════════════════════════════════════════
   Health & Care scope sentence (#ambito). While the display block
   crosses the viewport, the first half of the journey strikes through
   "de catálogo" (--strike) and the second half fills "por pedido."
   (--fill). Each note lights once its line is done. Scroll-linked
   drawing only, so it runs the same under reduced motion.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var kin = document.querySelector("[data-kin]");
  if (!kin) return;
  var notes = [].slice.call(kin.querySelectorAll("[data-kin-note]"));
  var ticking = false, last = -1;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function paint() {
    ticking = false;
    var r = kin.getBoundingClientRect(), vh = window.innerHeight;
    var p = clamp((vh * 0.82 - r.top) / (vh * 0.5));
    p = Math.round(p * 1000) / 1000;
    if (p === last) return;
    last = p;
    kin.style.setProperty("--strike", clamp(p * 2).toFixed(3));
    kin.style.setProperty("--fill", clamp((p - 0.5) * 2).toFixed(3));
    notes.forEach(function (n) { n.classList.toggle("is-on", p >= +n.getAttribute("data-kin-note")); });
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", ask, { passive: true });
  paint();
})();

/* ══════════════════════════════════════════════════════════════
   Informática service window (#servico). One progress value picks the
   step: 0 before the section starts, then 1 (the grid opens), 2 (an item
   goes into the ON4U order panel), 3 (sent, routed). The window gets
   .is-s1 to .is-s3 cumulatively; features up to the step are lit and the
   current one carries the bar. Wide, tall viewports pin the section and
   use its runway (a feature click jumps there); narrow or short ones use
   the window position in the viewport.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var sec = document.querySelector("[data-svc]");
  if (!sec) return;
  var win = sec.querySelector(".it-win");
  var feats = [].slice.call(sec.querySelectorAll(".it-feat"));
  if (!win || !feats.length) return;
  var stacked = window.matchMedia("(max-width: 899px), (max-height: 859px)");
  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var EDGES = [0.06, 0.38, 0.7];
  var ticking = false, current = -1;

  function setStep(n) {
    if (n === current) return;
    current = n;
    for (var k = 1; k <= 3; k++) win.classList.toggle("is-s" + k, n >= k);
    feats.forEach(function (f) {
      var st = +f.getAttribute("data-step");
      f.classList.toggle("is-on", st <= Math.max(n, 1));
      f.classList.toggle("is-cur", st === Math.max(n, 1));
    });
  }
  function runway() {
    var top = sec.getBoundingClientRect().top + window.scrollY;
    return { top: top, run: Math.max(1, sec.offsetHeight - window.innerHeight) };
  }
  function paint() {
    ticking = false;
    var p;
    if (stacked.matches) {
      var r = win.getBoundingClientRect(), vh = window.innerHeight;
      p = (vh * 0.9 - r.top) / (vh * 0.45 + r.height * 0.5);
    } else {
      var rw = runway();
      p = (window.scrollY - rw.top) / rw.run;
    }
    p = p < 0 ? 0 : p > 1 ? 1 : p;
    setStep(p < EDGES[0] ? 0 : p < EDGES[1] ? 1 : p < EDGES[2] ? 2 : 3);
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
  feats.forEach(function (f) {
    f.addEventListener("click", function () {
      if (stacked.matches) return;
      var n = +f.getAttribute("data-step"), rw = runway();
      var at = n === 1 ? (EDGES[0] + EDGES[1]) / 2 : n === 2 ? (EDGES[1] + EDGES[2]) / 2 : (EDGES[2] + 1) / 2;
      window.scrollTo({ top: Math.round(rw.top + rw.run * at), behavior: REDUCED ? "auto" : "smooth" });
    });
  });
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", ask, { passive: true });
  paint();
})();

/* ══════════════════════════════════════════════════════════════
   Informática route map (#como-aceder). A colour front crosses the map
   as the block moves up the viewport: along x when the lanes sit side by
   side with the hub, along y when everything stacks. Every [data-lit]
   piece gets its own share of the front as --lit (0 to 1) and is marked
   .is-lit past the middle. The merge curves are rebuilt in pixels from
   where the two outgoing wires end and where the hub is centred, so they
   stay attached whatever the copy length or language.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var map = document.querySelector("[data-routes]");
  if (!map) return;
  var sec = map.closest(".it-access");
  var pin = map.closest(".it-access-pin");
  // must match the CSS that pins .it-access-pin
  var pinned = window.matchMedia("(min-width: 900px) and (min-height: 720px)");
  var REST_IN = 0.1, REST_OUT = 0.16;
  var parts = [].slice.call(map.querySelectorAll("[data-lit]"));
  var merge = map.querySelector(".it-merge");
  var hub = map.querySelector(".it-hub");
  var outs = [].slice.call(map.querySelectorAll(".it-wire--out"));
  var stacked = window.matchMedia("(max-width: 899px)");
  var FEATHER = 24;
  var ticking = false;
  var NS = "http://www.w3.org/2000/svg";

  function layoutMerge() {
    if (!merge || !hub || outs.length < 2 || stacked.matches) return;
    var svg = merge.querySelector("svg");
    var m = merge.getBoundingClientRect();
    if (!svg || !m.width || !m.height) return;
    var hr = hub.getBoundingClientRect();
    var yh = hr.top + hr.height / 2 - m.top;
    var ys = outs.map(function (w) { var r = w.getBoundingClientRect(); return r.top + r.height / 2 - m.top; });
    var W = m.width, cx = W * 0.5;
    var curve = function (y0) { return "M0 " + y0.toFixed(1) + " C" + cx.toFixed(1) + " " + y0.toFixed(1) + "," + cx.toFixed(1) + " " + yh.toFixed(1) + "," + W.toFixed(1) + " " + yh.toFixed(1); };
    svg.setAttribute("viewBox", "0 0 " + W.toFixed(1) + " " + m.height.toFixed(1));
    svg.setAttribute("preserveAspectRatio", "none");
    var base = svg.querySelector(".it-merge-base");
    var lits = svg.querySelectorAll(".it-merge-lit");
    if (base) { base.setAttribute("d", curve(ys[0]) + " " + curve(ys[1])); base.removeAttribute("vector-effect"); }
    [].forEach.call(lits, function (l, i) { l.setAttribute("d", curve(ys[i])); l.removeAttribute("vector-effect"); });
  }

  function paint() {
    ticking = false;
    var r = map.getBoundingClientRect(), vh = window.innerHeight;
    var p;
    if (pinned.matches && sec && pin) {
      // share of the pinned travel: 0 the moment the wrap sticks (map centred),
      // 1 when it is about to release; a short rest at each end keeps the map
      // still and uncoloured on arrival and complete before it leaves
      var cs = getComputedStyle(sec);
      var padT = parseFloat(cs.paddingTop) || 0, padB = parseFloat(cs.paddingBottom) || 0;
      var stickTop = parseFloat(getComputedStyle(pin).top) || 0;
      var travel = sec.clientHeight - padT - padB - pin.offsetHeight;
      var raw = travel > 1 ? (stickTop - (sec.getBoundingClientRect().top + padT)) / travel : 1;
      p = (raw - REST_IN) / (1 - REST_IN - REST_OUT);
    } else {
      // stacked: start once the map is well inside the viewport, finish as its
      // bottom passes the lower third
      p = (vh * 0.72 - r.top) / Math.max(1, r.height + vh * 0.05);
    }
    p = p < 0 ? 0 : p > 1 ? 1 : p;
    var alongY = stacked.matches;
    var start = alongY ? r.top : r.left;
    var span = alongY ? r.height : r.width;
    var front = start + p * (span + FEATHER) - FEATHER / 2;
    parts.forEach(function (el) {
      var b = el.getBoundingClientRect();
      var a = alongY ? b.top : b.left, len = alongY ? b.height : b.width;
      var v = len > 0 ? (front - a) / len : 0;
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      el.style.setProperty("--lit", v.toFixed(3));
      el.classList.toggle("is-lit", v >= 0.5);
      if (el === merge) {
        [].forEach.call(el.querySelectorAll(".it-merge-lit"), function (l) { l.style.strokeDashoffset = (1 - v).toFixed(3); });
      }
    });
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
  function relayout() { layoutMerge(); ask(); }
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", relayout, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(map);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  relayout();
})();

/* ══════════════════════════════════════════════════════════════
   Projetos gallery (portfolio). Each tile is a plain link to its photo,
   so it still works without script. With script it opens a dialog;
   arrows, keys and a swipe walk the photos of the same area, and a click
   outside the photo or Esc closes it.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var tiles = [].slice.call(document.querySelectorAll(".pf-tile"));
  if (!tiles.length || typeof HTMLDialogElement !== "function") return;
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  var dlg = document.createElement("dialog");
  dlg.className = "pf-lb";
  dlg.setAttribute("aria-label", "Fotografia ampliada");
  dlg.setAttribute("tabindex", "-1"); // focus goes to the dialog on open, not to the first arrow
  dlg.innerHTML =
    '<img class="pf-lb-img" alt="">' +
    '<p class="pf-lb-count" aria-live="polite"></p>' +
    '<button type="button" class="pf-lb-btn pf-lb-prev" aria-label="Fotografia anterior">' + ARROW + '</button>' +
    '<button type="button" class="pf-lb-btn pf-lb-next" aria-label="Fotografia seguinte">' + ARROW.replace('d="M15 6l-6 6 6 6"', 'd="M9 6l6 6-6 6"') + '</button>' +
    '<button type="button" class="pf-lb-btn pf-lb-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
  document.body.appendChild(dlg);
  var img = dlg.querySelector(".pf-lb-img"), count = dlg.querySelector(".pf-lb-count");
  var prev = dlg.querySelector(".pf-lb-prev"), next = dlg.querySelector(".pf-lb-next");
  var set = [], i = 0, x0 = null;

  function paint() {
    var t = set[i], thumb = t.querySelector("img");
    img.src = t.getAttribute("href");
    img.alt = thumb ? thumb.alt : "";
    count.textContent = (i + 1) + " / " + set.length;
    prev.hidden = next.hidden = set.length < 2;
    if (set.length > 1) { new Image().src = set[(i + 1) % set.length].getAttribute("href"); }
  }
  function go(d) { if (set.length < 2) return; i = (i + d + set.length) % set.length; paint(); }

  tiles.forEach(function (t) {
    t.addEventListener("click", function (e) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var group = t.closest(".pf-group") || document;
      set = [].slice.call(group.querySelectorAll(".pf-tile"));
      i = set.indexOf(t);
      paint();
      dlg.showModal();
      dlg.focus();
    });
  });
  prev.addEventListener("click", function () { go(-1); });
  next.addEventListener("click", function () { go(1); });
  dlg.querySelector(".pf-lb-close").addEventListener("click", function () { dlg.close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
  });
  dlg.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener("touchend", function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 45) go(dx < 0 ? 1 : -1);
  });
  dlg.addEventListener("close", function () { img.removeAttribute("src"); });
})();

/* ══════════════════════════════════════════════════════════════
   Produção workshop strip (#oficina). While the section is pinned, the
   share of its travel (with a short rest at each end) slides the track
   so its last frame ends at the right gutter, lights every frame the
   scroll has reached and fills the rail. Outside the pinned layout the
   strip is native horizontal scroll and every frame stays lit.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var sec = document.querySelector("[data-shop]");
  if (!sec) return;
  var pin = sec.querySelector(".pr-shop-pin");
  var track = sec.querySelector("[data-shop-track]");
  var frames = [].slice.call(sec.querySelectorAll(".pr-shop-frame"));
  if (!pin || !track || !frames.length) return;
  var pinned = window.matchMedia("(min-width: 900px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)");
  var REST_IN = 0.06, REST_OUT = 0.1, ticking = false;
  function paint() {
    ticking = false;
    if (!pinned.matches) {
      track.style.removeProperty("--shop-x");
      frames.forEach(function (f) { f.classList.add("is-lit"); });
      return;
    }
    var cs = getComputedStyle(sec);
    var padT = parseFloat(cs.paddingTop) || 0, padB = parseFloat(cs.paddingBottom) || 0;
    var stickTop = parseFloat(getComputedStyle(pin).top) || 0;
    var travel = sec.clientHeight - padT - padB - pin.offsetHeight;
    var raw = travel > 1 ? (stickTop - (sec.getBoundingClientRect().top + padT)) / travel : 1;
    var p = (raw - REST_IN) / (1 - REST_IN - REST_OUT);
    p = p < 0 ? 0 : p > 1 ? 1 : p;
    var over = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    track.style.setProperty("--shop-x", (-over * p).toFixed(1) + "px");
    sec.style.setProperty("--shop-p", p.toFixed(4));
    var reach = p * (frames.length - 1) + 0.5;
    frames.forEach(function (f, i) { f.classList.toggle("is-lit", i <= reach); });
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", ask, { passive: true });
  if (pinned.addEventListener) pinned.addEventListener("change", ask);
  paint();
})();

/* ══════════════════════════════════════════════════════════════
   Process window (.pz, homepage #como-funciona and Produção
   #como-trabalhamos). One progress value p (0 to 1) drives it: step k
   is current while p*N is in [k, k+1), and q = p*N - k is how far its
   screen has played (fields, checks, bars, milestones scrub with q in
   CSS). Wide, tall viewports pin the section: p is the share of the
   pinned travel, with a short rest at each end so the stage arrives
   still and leaves complete. Elsewhere p follows a reading line (below
   the sticky window on narrow screens, mid-viewport otherwise) through
   the step list. The step change itself is a timed cross-fade in CSS.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var roots = [].slice.call(document.querySelectorAll("[data-pz]"));
  if (!roots.length) return;
  // must match the CSS that pins .pz-pin
  var pinned = window.matchMedia("(min-width: 900px) and (min-height: 700px)");
  var narrow = window.matchMedia("(max-width: 899px)");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var REST_IN = 0.08, REST_OUT = 0.1;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  roots.forEach(function (root) {
    var sec = root.closest(".pz-sec");
    var run = root.closest(".pz-run");
    var pin = root.closest(".pz-pin");
    var list = root.querySelector(".pz-steps");
    var win = root.querySelector(".pz-win");
    var steps = [].slice.call(root.querySelectorAll(".pz-step"));
    var panels = [].slice.call(root.querySelectorAll(".pz-panel"));
    var segs = [].slice.call(root.querySelectorAll(".pz-rail i"));
    var count = root.querySelector("[data-pz-count]");
    var who = root.querySelector(".pz-who");
    var N = steps.length;
    if (!N || panels.length !== N || !list || !win) return;
    var cur = -1, ticking = false, centres = [];
    root.classList.add("is-live");
    if (sec) sec.classList.add("is-live");

    // share of the pinned travel: 0 the moment the stage sticks, 1 as it releases
    function travel() {
      return { stick: parseFloat(getComputedStyle(pin).top) || 0, len: run.clientHeight - pin.offsetHeight };
    }
    function measure() {
      var lr = list.getBoundingClientRect();
      centres = steps.map(function (s) {
        var n = s.querySelector(".pz-n").getBoundingClientRect();
        return n.top + n.height / 2 - lr.top;
      });
      list.style.setProperty("--rail-top", centres[0].toFixed(1) + "px");
      list.style.setProperty("--rail-h", Math.max(0, centres[N - 1] - centres[0]).toFixed(1) + "px");
    }
    function progress() {
      if (pinned.matches && run && pin) {
        var t = travel();
        var raw = t.len > 1 ? (t.stick - run.getBoundingClientRect().top) / t.len : 1;
        return clamp((raw - REST_IN) / (1 - REST_IN - REST_OUT));
      }
      // each step owns the stretch from its top to the next step's top
      var vh = window.innerHeight, ref;
      var tops = steps.map(function (s) { return s.getBoundingClientRect().top; });
      var zone = N > 1 ? tops[1] - tops[0] : steps[0].offsetHeight;
      var end = tops[N - 1] + zone;
      if (narrow.matches) {
        // the step is current from the moment it enters below the window until
        // it reaches the window, so its text is always readable while it plays
        ref = Math.min(vh - 24, win.getBoundingClientRect().bottom + 12 + zone);
      } else {
        ref = vh * 0.5;
        end = steps[N - 1].getBoundingClientRect().bottom;
      }
      for (var i = 0; i < N; i++) {
        var next = i < N - 1 ? tops[i + 1] : end;
        if (ref < next || i === N - 1) return clamp((i + clamp((ref - tops[i]) / Math.max(1, next - tops[i]))) / N);
      }
      return 0;
    }
    function paint() {
      ticking = false;
      var x = progress() * N;
      var k = Math.min(N - 1, Math.floor(x));
      var q = clamp(x - k);
      var front = k < N - 1 ? centres[k] + (centres[k + 1] - centres[k]) * q : centres[N - 1];
      list.style.setProperty("--lit-h", Math.max(0, front - centres[0]).toFixed(1) + "px");
      steps.forEach(function (s, i) {
        s.classList.toggle("is-on", i <= k);
        s.classList.toggle("is-cur", i === k);
      });
      panels.forEach(function (pn, i) {
        pn.style.setProperty("--q", clamp(x - i).toFixed(3));
        pn.classList.toggle("is-cur", i === k);
        pn.classList.toggle("is-past", i < k);
      });
      segs.forEach(function (sg, i) { sg.style.setProperty("--s", clamp(x - i).toFixed(3)); });
      if (k !== cur) {
        // the same contact answers for the new step too: a short ring on the chip
        if (cur !== -1 && who && !reduced.matches) { who.classList.remove("is-ping"); void who.offsetWidth; who.classList.add("is-ping"); }
        cur = k;
        if (count) count.textContent = (k < 9 ? "0" : "") + (k + 1);
      }
    }
    function ask() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
    function relayout() { measure(); ask(); }

    // a step click jumps to the point where its screen has finished playing
    steps.forEach(function (s, i) {
      s.addEventListener("click", function () {
        if (!pinned.matches || !run || !pin) return;
        var t = travel();
        var raw = REST_IN + ((i + 0.86) / N) * (1 - REST_IN - REST_OUT);
        var y = run.getBoundingClientRect().top + window.scrollY - t.stick + raw * t.len;
        window.scrollTo({ top: Math.round(y), behavior: reduced.matches ? "auto" : "smooth" });
      });
    });
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", relayout, { passive: true });
    if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(list);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
    relayout();
  });
})();

/* ══════════════════════════════════════════════════════════════
   Centro operacional gate (importacao #hub). The line starts at the
   first check and runs to the panel's right edge (or down through the
   checks when they stack). Its front is tied to the panel's position in
   the viewport; each check closes as the front crosses it, and the words
   of the request sentence light when their step is reached: the request
   at once, "confirmação" and "validação" with the second and third
   checks, the proposal at the end.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var root = document.querySelector("[data-gate]");
  if (!root) return;
  var line = root.querySelector(".im-gate-line");
  var stages = [].slice.call(root.querySelectorAll(".im-pipe-stage"));
  var cks = stages.map(function (s) { return s.querySelector(".im-gate-ck"); });
  var words = [].slice.call(document.querySelectorAll("[data-gate-at]"));
  var stacked = window.matchMedia("(max-width: 820px)");
  if (!line || !cks.length || cks.some(function (c) { return !c; })) return;
  var geo = null, ticking = false;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  root.classList.add("is-live");

  function measure() {
    var r = root.getBoundingClientRect();
    var c = cks.map(function (k) {
      var b = k.getBoundingClientRect();
      return { x: b.left + b.width / 2 - r.left, y: b.top + b.height / 2 - r.top, R: b.width / 2 };
    });
    var alongY = stacked.matches;
    root.classList.toggle("is-y", alongY);
    if (alongY) {
      geo = { y: true, from: c[0].y, to: c[c.length - 1].y, c: c };
      line.style.cssText = "left:" + (c[0].x - 1).toFixed(1) + "px;top:" + c[0].y.toFixed(1) + "px;width:2px;height:" + (geo.to - geo.from).toFixed(1) + "px";
    } else {
      var right = r.width - (parseFloat(getComputedStyle(root).paddingRight) || 0);
      geo = { y: false, from: c[0].x, to: right, c: c };
      line.style.cssText = "top:" + (c[0].y - 1).toFixed(1) + "px;left:" + c[0].x.toFixed(1) + "px;height:2px;width:" + (right - c[0].x).toFixed(1) + "px";
    }
  }
  function paint() {
    ticking = false;
    if (!geo) measure();
    var r = root.getBoundingClientRect(), vh = window.innerHeight;
    var R = geo.c[0].R, front, p;
    if (geo.y) {
      front = vh * 0.62 - r.top; // a reading line at 62% of the viewport
      p = clamp((front - geo.from + R) / Math.max(1, geo.to - geo.from + 2 * R));
    } else {
      p = clamp((vh * 0.86 - r.top) / (vh * 0.48));
      front = geo.from - R + p * (geo.to - geo.from + R);
    }
    line.style.setProperty("--lit", Math.max(0, Math.min(geo.to - geo.from, front - geo.from)).toFixed(1) + "px");
    var closed = stages.map(function (s, i) {
      var c = geo.c[i], at = geo.y ? c.y : c.x;
      var l = clamp((front - (at - c.R)) / (2 * c.R));
      s.style.setProperty("--l", l.toFixed(3));
      return l >= 0.98;
    });
    words.forEach(function (w) {
      var at = w.getAttribute("data-gate-at");
      var on = at === "start" ? p > 0.01 : at === "end" ? p >= 0.98 : !!closed[+at];
      w.classList.toggle("is-lit", on);
    });
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
  function relayout() { measure(); ask(); }
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", relayout, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(root);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  relayout();
})();
