document.addEventListener('DOMContentLoaded', () => {
    const root = document.documentElement;
    const header = document.getElementById('site-header');
    const inner = header.querySelector('.header-inner');
    const actions = header.querySelector('.header-actions');
    const menuButton = header.querySelector('.menu-button');
    const menu = document.getElementById('site-menu');
    const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover');

    /* ----------------------------------------------------------
       1. Responsive Header / Native Popover Menu
       ---------------------------------------------------------- */
    let lastHeaderWidth = header.clientWidth;

    const closeMenu = () => {
        if (supportsPopover && menu.hasAttribute('popover') && menu.matches(':popover-open')) {
            menu.hidePopover();
        } else {
            menu.classList.remove('is-fallback-open');
            menuButton.setAttribute('aria-expanded', 'false');
        }
    };

    const syncMenuLayout = () => {
        const wasWide = header.classList.contains('is-wide');
        const wasOpen = supportsPopover && menu.hasAttribute('popover')
            ? menu.matches(':popover-open')
            : menu.classList.contains('is-fallback-open');

        header.classList.add('is-measuring', 'is-wide');
        menu.removeAttribute('popover');
        menu.classList.remove('is-fallback-open');

        const fits = inner.scrollWidth <= inner.clientWidth && actions.scrollWidth <= actions.clientWidth;

        if (!fits) {
            header.classList.remove('is-wide');
            if (supportsPopover) {
                menu.setAttribute('popover', 'auto');
                if (wasOpen && !wasWide) menu.showPopover();
            } else if (wasOpen && !wasWide) {
                menu.classList.add('is-fallback-open');
            }
        } else {
            menuButton.setAttribute('aria-expanded', 'false');
        }

        requestAnimationFrame(() => header.classList.remove('is-measuring'));
    };

    if (supportsPopover) {
        menu.addEventListener('toggle', (event) => {
            menuButton.setAttribute('aria-expanded', String(event.newState === 'open'));
        });
    } else {
        menu.removeAttribute('popover');
        menuButton.addEventListener('click', () => {
            const open = menu.classList.toggle('is-fallback-open');
            menuButton.setAttribute('aria-expanded', String(open));
        });
        document.addEventListener('click', (event) => {
            if (!header.contains(event.target)) closeMenu();
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') closeMenu();
        });
    }

    syncMenuLayout();
    const resizeObserver = new ResizeObserver(() => {
        const width = header.clientWidth;
        if (header.classList.contains('is-wide') || width > lastHeaderWidth) {
            syncMenuLayout();
        }
        lastHeaderWidth = width;
    });
    resizeObserver.observe(header);
    resizeObserver.observe(menu);

    menu.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', () => {
            if (!header.classList.contains('is-wide')) closeMenu();
        });
    });

    /* ----------------------------------------------------------
       2. Scroll State & Scrollspy (with native + IO fallback)
       ---------------------------------------------------------- */
    const updateScrollState = () => {
        header.classList.toggle('is-scrolled', window.scrollY > 24);
    };
    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });

    const navLinks = menu.querySelectorAll('a[href^="#"]');
    const sections = Array.from(navLinks, link => document.querySelector(link.hash));
    let currentSection;
    const updateCurrentSection = () => {
        const atEnd = window.scrollY + window.innerHeight >= root.scrollHeight - 2;
        const current = atEnd ? sections.at(-1) : sections.filter(section =>
            section.getBoundingClientRect().top <= window.innerHeight * 0.35
        ).pop();
        if (current === currentSection) return;
        currentSection = current;
        navLinks.forEach(link => {
            if (link.hash === '#' + current?.id) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        });
    };
    updateCurrentSection();
    window.addEventListener('scroll', updateCurrentSection, { passive: true });
    window.addEventListener('resize', updateCurrentSection);

    /* ----------------------------------------------------------
       3. Theme Toggle (Light / Dark, synced with system default)
       ---------------------------------------------------------- */
    const themeToggle = document.getElementById('theme-toggle');
    const prefersDarkMQ = window.matchMedia('(prefers-color-scheme: dark)');

    const getEffectiveTheme = () => {
        const explicit = root.getAttribute('data-theme');
        if (explicit === 'dark' || explicit === 'light') return explicit;
        return prefersDarkMQ.matches ? 'dark' : 'light';
    };

    const syncThemeButton = () => {
        const dark = getEffectiveTheme() === 'dark';
        themeToggle.setAttribute('aria-pressed', String(dark));
        themeToggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    };
    syncThemeButton();

    themeToggle.addEventListener('click', () => {
        const next = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try {
            localStorage.setItem('portfolio-theme', next);
        } catch (e) {}
        syncThemeButton();
    });

    prefersDarkMQ.addEventListener('change', () => {
        if (!root.getAttribute('data-theme')) syncThemeButton();
    });

    /* ----------------------------------------------------------
       4. Project and pipeline tabs
       ---------------------------------------------------------- */
    // Tabs use automatic activation and a single tab stop.
    document.querySelectorAll('[role="tablist"]').forEach(list => {
        const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
        list.addEventListener('keydown', event => {
            const index = tabs.indexOf(event.target);
            if (index < 0) return;
            const next = {
                ArrowLeft: (index + tabs.length - 1) % tabs.length,
                ArrowRight: (index + 1) % tabs.length,
                Home: 0,
                End: tabs.length - 1
            }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            tabs[next].focus();
            tabs[next].click();
        });
        list.addEventListener('click', event => {
            const selected = event.target.closest('[role="tab"]');
            if (selected) tabs.forEach(tab => tab.tabIndex = tab === selected ? 0 : -1);
        });
    });

    const stageData = {
        ingest: {
            desc: document.getElementById('stage-desc').textContent.trim(),
            code: document.getElementById('stage-code').textContent
        },
        transform: {
            desc: 'AWS Glue checks the raw JSON and converts it to Parquet. Grouping files by year and month lets queries skip unrelated dates.',
            code: `Input     JSON in S3
Job       AWS Glue ETL
Checks    Data quality
Output    Parquet by year/month`
        },
        serve: {
            desc: 'Athena runs SQL directly on the Parquet files in S3. Grafana uses the results to show playoff statistics across seasons.',
            code: `Input     Parquet in S3
Query     Athena SQL
Display   Grafana dashboards
Coverage  1995–present`
        }
    };

    const stageTabs = document.querySelectorAll('.stage-tab');
    const dagNodes = document.querySelectorAll('.dag-node');
    const stagePanel = document.getElementById('stage-panel');
    const stageDesc = document.getElementById('stage-desc');
    const stageCode = document.getElementById('stage-code');

    stageTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            const key = tab.dataset.stage;
            const data = stageData[key];
            if (!data) return;

            stageTabs.forEach((t) => {
                const active = t === tab;
                t.classList.toggle('is-active', active);
                t.setAttribute('aria-selected', String(active));
            });

            dagNodes.forEach((node) => {
                node.classList.toggle('is-active', node.dataset.node === key);
            });

            stagePanel.setAttribute('aria-labelledby', tab.id);
            stageDesc.textContent = data.desc;
            stageCode.textContent = data.code;
        });
    });

    /* ----------------------------------------------------------
       5. Native Case-Study <dialog> Modal
       ---------------------------------------------------------- */
    const caseStudies = {
        tickerlens: {
            badge: 'Full-stack engineering · Equity research',
            title: 'Tickerlens',
            summary: 'A price chart tells investors what changed. Tickerlens lets them investigate why by comparing two companies or periods, reading management commentary and testing a valuation against reported cash flow.',
            flow: ['SEC EDGAR', 'Python + SQLite', 'FastAPI + Jinja2', 'HTMX + Plotly'],
            points: [
                'I used Claude Code, Codex and Gemini across the stack. I kept project rules in CLAUDE.md, recorded design decisions and used a handoff file to pick up work across sessions.',
                'I separated financial calculations from the AI coding workflow. Python rules generate each briefing, and GitHub Actions runs the pytest suite on pull requests.',
                'I built a five-year discounted cash flow model with 25 combinations of discount rates and long-term growth rates. Investors can see how much the valuation depends on their assumptions.'
            ],
            stack: ['Python 3.12', 'FastAPI', 'HTMX', 'Alpine.js', 'Plotly', 'SQLite', 'Docker'],
            repo: 'https://github.com/pyou-7/Tickerlens'
        },
        nba: {
            badge: 'Cloud data engineering · 2025',
            title: 'NBA Playoffs AWS Serverless Pipeline',
            summary: 'I built a serverless workflow that takes NBA playoff stats from a sports API to a Grafana dashboard. Each daily run processes only new games.',
            flow: ['Balldontlie API', 'Lambda + Firehose', 'S3 + Glue ETL (Parquet)', 'Athena + Grafana'],
            points: [
                'I loaded historical games once, then scheduled AWS Lambda with EventBridge to collect new stats on game days.',
                'Glue stages each batch in Parquet. Only batches that pass checks for missing values and duplicates are appended to the production table.',
                'I used CloudWatch to monitor the pipeline and connected Grafana to Athena so analysts could compare teams and players across seasons.'
            ],
            stack: ['AWS Lambda', 'Kinesis Firehose', 'Amazon S3', 'EventBridge', 'AWS Glue', 'Athena', 'Grafana'],
            repo: 'https://github.com/pyou-7/NBA-Playoffs-Serverless-Data-Pipeline'
        },
        zoomcamp: {
            badge: 'Cloud warehousing · 2026',
            title: 'Data Engineering Zoomcamp',
            summary: 'I provisioned a cloud warehouse with Terraform and built tested dbt models for reporting.',
            flow: ['Docker + Terraform', 'Kestra / Bruin ELT', 'BigQuery / DuckDB', 'dbt Star Schema'],
            points: [
                'Provisioned GCS buckets and BigQuery datasets reproducibly using Terraform variables and state.',
                'Optimized BigQuery analytical queries with partitioning, clustering, and BigQuery ML.',
                'Built Kimball fact/dimension models in dbt Core using SQL, Jinja ref(), and schema.yml data tests.'
            ],
            stack: ['Docker', 'Terraform', 'PostgreSQL', 'Kestra', 'BigQuery', 'dbt Core', 'DuckDB', 'Bruin'],
            repo: 'https://github.com/pyou-7/Data_Engineer_Zoomcamp'
        },
        applypro: {
            badge: 'GenAI · 2025',
            title: 'ApplyPro.ai',
            summary: 'The app compares résumés with job descriptions, then drafts outreach for the selected role.',
            flow: ['PDF Resume', 'Nomic Embeddings', 'Cosine / FAISS Match', 'GPT + DOCX/EML'],
            points: [
                'Uses SentenceTransformers (nomic-embed-text-v1) with cosine similarity and optional FAISS vector search.',
                'Generates personalized cover letters (.docx) and recruiter outreach emails (.eml) using GPT-3.5 Turbo and BART summarization.',
                'Streamlit lets users review ranked jobs before generating documents.'
            ],
            stack: ['Python', 'GPT-3.5 Turbo', 'HuggingFace', 'SentenceTransformers', 'FAISS', 'Streamlit'],
            repo: 'https://github.com/pyou-7/ApplyPro-AI-An-LLM-Powered-Job-Application-Assistant'
        },
        tokyo: {
            badge: 'Data Warehouse · 2024',
            title: 'Tokyo Olympic Azure Pipeline',
            summary: 'I transformed raw Olympic datasets into SQL tables for reporting in Azure Synapse.',
            flow: ['Raw Olympic Data', 'Azure Data Factory', 'Databricks (Spark)', 'Synapse Analytics'],
            points: [
                'Orchestrated data ingestion into Azure cloud storage via Azure Data Factory.',
                'Transformed and cleaned multi-table datasets using Apache Spark notebooks in Databricks.',
                'Loaded curated outputs into Azure Synapse Analytics for SQL-based reporting.'
            ],
            stack: ['Azure Data Factory', 'Databricks', 'Apache Spark', 'Synapse Analytics', 'Python'],
            repo: 'https://github.com/pyou-7/tokyo-olympic-azure-data-engineering-project'
        }
    };

    const dialog = document.getElementById('project-dialog');
    const dialogBadge = document.getElementById('dialog-badge');
    const dialogTitle = document.getElementById('dialog-title');
    const dialogSummary = document.getElementById('dialog-summary');
    const dialogFlow = document.getElementById('dialog-flow');
    const dialogPoints = document.getElementById('dialog-points');
    const dialogStack = document.getElementById('dialog-stack');
    const dialogRepo = document.getElementById('dialog-repo');

    const openProjectModal = (key) => {
        const item = caseStudies[key];
        if (!item) return;

        dialogBadge.textContent = item.badge;
        dialogTitle.textContent = item.title;
        dialogSummary.textContent = item.summary;
        dialogRepo.href = item.repo;

        dialogFlow.replaceChildren();
        item.flow.forEach((step, idx) => {
            const pill = document.createElement('span');
            pill.className = 'flow-step';
            pill.textContent = step;
            dialogFlow.appendChild(pill);
            if (idx < item.flow.length - 1) {
                const arrow = document.createElement('span');
                arrow.className = 'flow-arrow';
                arrow.setAttribute('aria-hidden', 'true');
                arrow.textContent = '→';
                dialogFlow.appendChild(arrow);
            }
        });

        dialogPoints.replaceChildren();
        item.points.forEach((pt) => {
            const li = document.createElement('li');
            li.textContent = pt;
            dialogPoints.appendChild(li);
        });

        dialogStack.replaceChildren();
        item.stack.forEach((tech) => {
            const tag = document.createElement('span');
            tag.className = 'tech-tag';
            tag.textContent = tech;
            dialogStack.appendChild(tag);
        });

        document.getElementById('nba-demo').hidden = key !== 'nba';
        dialogFlow.hidden = key === 'nba';
        if (key === 'nba') document.getElementById('tab-ingest').click();
        dialog.showModal();
        dialog.scrollTop = 0;
    };

    document.querySelectorAll('[data-open-modal]').forEach((trigger) => {
        trigger.addEventListener('click', () => openProjectModal(trigger.dataset.openModal));
    });

    document.getElementById('dialog-close').addEventListener('click', () => dialog.close());
    document.getElementById('dialog-dismiss').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
        const rect = dialog.getBoundingClientRect();
        const outside =
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom;
        if (outside) dialog.close();
    });

    /* ----------------------------------------------------------
       6. Copy Email Button with Accessible Live Feedback
       ---------------------------------------------------------- */
    const copyBtn = document.getElementById('copy-email');
    const copyLabel = document.getElementById('copy-email-label');
    const copyFeedback = document.getElementById('copy-feedback');
    let copyTimer;

    copyBtn.addEventListener('click', async () => {
        const email = copyBtn.dataset.email;
        try {
            await navigator.clipboard.writeText(email);
            copyLabel.textContent = 'Copied!';
            copyFeedback.textContent = `Copied ${email} to clipboard.`;
        } catch (err) {
            const selection = window.getSelection();
            selection.selectAllChildren(document.querySelector('.email-link span'));
            copyFeedback.textContent = 'Email selected. Copy with your keyboard or device menu.';
        }
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
            copyLabel.textContent = 'Copy email';
            copyFeedback.textContent = '';
        }, 2200);
    });
});

// Show the entire experience section for printing without changing the reader's place.
const careerDetails = document.querySelector('#experience details');
let wasExpanded;
window.addEventListener('beforeprint', () => {
    wasExpanded = careerDetails.open;
    careerDetails.open = true;
});
window.addEventListener('afterprint', () => {
    careerDetails.open = wasExpanded;
});
