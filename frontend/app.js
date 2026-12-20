const DEFAULT_API_BASE = "http://localhost:8000";
const STORAGE_KEY = "filmpro_api_base_url";

const elements = {
  form: document.getElementById("recommendation-form"),
  input: document.getElementById("preferences-input"),
  charCounter: document.getElementById("char-counter"),
  charHint: document.getElementById("char-hint"),
  submitBtn: document.getElementById("submit-btn"),
  submitBtnText: document.getElementById("submit-btn-text"),
  errorBanner: document.getElementById("error-banner"),
  errorMessage: document.getElementById("error-message"),
  loadingSection: document.getElementById("loading-section"),
  resultsSection: document.getElementById("results-section"),
  moviesGrid: document.getElementById("movies-grid"),
  totalCount: document.getElementById("total-count"),
  clearResultsBtn: document.getElementById("clear-results-btn"),
  apiStatusDot: document.getElementById("api-status-dot"),
  apiStatusPing: document.getElementById("api-status-ping"),
  apiStatusText: document.getElementById("api-status-text"),
  toggleSettingsBtn: document.getElementById("toggle-settings-btn"),
  settingsPanel: document.getElementById("settings-panel"),
  apiUrlInput: document.getElementById("api-url-input"),
  saveApiUrlBtn: document.getElementById("save-api-url-btn"),
};

function getApiBaseUrl() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return (saved || DEFAULT_API_BASE).replace(/\/+$/, "");
}

function setApiBaseUrl(url) {
  const cleaned = url.trim().replace(/\/+$/, "") || DEFAULT_API_BASE;
  localStorage.setItem(STORAGE_KEY, cleaned);
  elements.apiUrlInput.value = cleaned;
  checkApiHealth();
}

function updateCharCounter() {
  const len = elements.input.value.length;
  elements.charCounter.textContent = `${len} / 500`;

  if (len === 0) {
    elements.charHint.textContent = "Mínimo de 10 caracteres";
    elements.charHint.className = "text-neutral-500";
  } else if (len < 10) {
    elements.charHint.textContent = `Faltam ${10 - len} caracteres`;
    elements.charHint.className = "text-orange-400";
  } else {
    elements.charHint.textContent = "Pronto para recomendar";
    elements.charHint.className = "text-emerald-400";
  }
}

async function checkApiHealth() {
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(4000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (data && data.status === "ok") {
      elements.apiStatusDot.className = "relative inline-flex rounded-full h-2 w-2 bg-emerald-400";
      elements.apiStatusPing.className = "animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75";
      elements.apiStatusText.textContent = "API Online";
      return;
    }
    throw new Error("Resposta inesperada");
  } catch {
    elements.apiStatusDot.className = "relative inline-flex rounded-full h-2 w-2 bg-red-500";
    elements.apiStatusPing.className = "hidden";
    elements.apiStatusText.textContent = "API Offline";
  }
}

function showError(message) {
  elements.errorMessage.textContent = message;
  elements.errorBanner.classList.remove("hidden");
}

function hideError() {
  elements.errorBanner.classList.add("hidden");
  elements.errorMessage.textContent = "";
}

function setLoading(isLoading) {
  elements.submitBtn.disabled = isLoading;
  elements.input.disabled = isLoading;

  if (isLoading) {
    elements.submitBtnText.textContent = "Gerando Curadoria...";
    elements.loadingSection.classList.remove("hidden");
    elements.resultsSection.classList.add("hidden");
  } else {
    elements.submitBtnText.textContent = "Recomendar Filmes";
    elements.loadingSection.classList.add("hidden");
  }
}

function escapeHtml(text) {
  if (text === null || text === undefined) return "";
  const div = document.createElement("div");
  div.textContent = String(text);
  return div.innerHTML;
}

function renderCast(castList) {
  if (!Array.isArray(castList) || castList.length === 0) return "";

  const items = castList
    .slice(0, 4)
    .map((member) => {
      const name = escapeHtml(member.name);
      const character = member.character ? ` <span class="text-neutral-500">(${escapeHtml(member.character)})</span>` : "";
      return `<span class="text-[11px] rounded-md bg-white/5 text-neutral-300 ring-1 ring-white/10 px-2 py-0.5">${name}${character}</span>`;
    })
    .join("");

  return `
    <div class="space-y-1.5">
      <div class="text-[10px] uppercase tracking-wider text-neutral-500">Elenco</div>
      <div class="flex flex-wrap gap-1.5">${items}</div>
    </div>
  `;
}

function renderOptionalBadges(title, items, variantClass) {
  if (!Array.isArray(items) || items.length === 0) return "";

  const badges = items
    .map((item) => `<span class="text-[10px] rounded-md px-2 py-0.5 ${variantClass}">${escapeHtml(item)}</span>`)
    .join("");

  return `
    <div class="space-y-1.5">
      <div class="text-[10px] uppercase tracking-wider text-neutral-500">${escapeHtml(title)}</div>
      <div class="flex flex-wrap gap-1.5">${badges}</div>
    </div>
  `;
}

function createMovieCard(movie, index) {
  const isFeatured = index === 0;
  const title = escapeHtml(movie.title);
  const year = escapeHtml(movie.release_year);
  const director = escapeHtml(movie.director);
  const duration = escapeHtml(movie.duration_minutes);
  const language = escapeHtml(movie.primary_language);
  const ageRating = escapeHtml(movie.age_rating);
  const synopsis = escapeHtml(movie.synopsis);
  const reason = escapeHtml(movie.recommendation_reason);
  const rating = typeof movie.imdb_rating === "number" ? movie.imdb_rating.toFixed(1) : escapeHtml(movie.imdb_rating);

  const genresHtml = Array.isArray(movie.genres)
    ? movie.genres
        .map(
          (genre) =>
            `<span class="text-[10px] rounded-md bg-orange-500/10 text-orange-400 ring-1 ring-orange-500/20 px-2 py-0.5 uppercase">${escapeHtml(genre)}</span>`
        )
        .join("")
    : "";

  const posterHtml =
    movie.poster_url && movie.poster_url !== "N/A"
      ? `<img
          src="${escapeHtml(movie.poster_url)}"
          alt="Pôster de ${title}"
          loading="lazy"
          onerror="this.parentElement.innerHTML='<div class=\\'w-full h-full flex flex-col items-center justify-center text-neutral-600 gap-2\\'><i data-lucide=\\'clapperboard\\' class=\\'w-8 h-8 text-orange-500/40\\'></i><span class=\\'text-xs\\'>Pôster indisponível</span></div>'; if(window.lucide) lucide.createIcons();"
          class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />`
      : `<div class="w-full h-full flex flex-col items-center justify-center text-neutral-600 gap-2">
          <i data-lucide="clapperboard" class="w-8 h-8 text-orange-500/40"></i>
          <span class="text-xs">Pôster indisponível</span>
        </div>`;

  const cardWrapperClass = isFeatured
    ? "relative rounded-[28px] p-[1.5px] electric-card bg-gradient-to-b from-yellow-300/70 via-orange-500/70 to-white/10 group animate-entry"
    : "relative rounded-[28px] ring-1 ring-white/10 bg-[#0A0A0A] hover:ring-orange-500/40 transition-all duration-300 group animate-entry";

  const innerClass = isFeatured
    ? "relative z-10 bg-[#0A0A0A] rounded-[26.5px] h-full p-5 flex flex-col gap-4 overflow-hidden"
    : "relative z-10 rounded-[28px] h-full p-5 flex flex-col gap-4 overflow-hidden";

  return `
    <article class="${cardWrapperClass}" style="animation-delay: ${Math.min(index * 75, 450)}ms">
      <div class="${innerClass}">
        <!-- Poster + Top Badges -->
        <div class="relative h-56 w-full rounded-2xl overflow-hidden bg-neutral-900 border border-white/5">
          ${posterHtml}
          <div class="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-transparent to-black/40"></div>

          <!-- Top left: Featured / Age rating -->
          <div class="absolute top-3 left-3 flex items-center gap-2">
            ${
              isFeatured
                ? `<span class="text-[10px] uppercase text-orange-300 border border-orange-400/30 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md flex items-center gap-1">
                    <i data-lucide="sparkles" class="w-3 h-3 text-orange-400"></i> Destaque
                  </span>`
                : ""
            }
            <span class="text-[10px] uppercase text-neutral-200 border border-white/15 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md">
              ${ageRating}
            </span>
          </div>

          <!-- Top right: IMDb Rating -->
          <div class="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-orange-500/30">
            <i data-lucide="star" class="w-3.5 h-3.5 text-orange-400 fill-orange-400"></i>
            <span class="text-xs font-semibold text-white">${rating}</span>
          </div>

          <!-- Bottom meta inside poster -->
          <div class="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-neutral-300">
            <span class="flex items-center gap-1 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded-md border border-white/10">
              <i data-lucide="calendar" class="w-3 h-3 text-orange-400"></i> ${year}
            </span>
            <span class="flex items-center gap-1 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded-md border border-white/10">
              <i data-lucide="clock" class="w-3 h-3 text-orange-400"></i> ${duration} min
            </span>
            <span class="flex items-center gap-1 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded-md border border-white/10">
              <i data-lucide="globe" class="w-3 h-3 text-orange-400"></i> ${language}
            </span>
          </div>
        </div>

        <!-- Title & Director -->
        <div>
          <h3 class="text-xl text-white font-bricolage font-light tracking-tight leading-snug mb-1 group-hover:text-orange-200 transition-colors">
            ${title}
          </h3>
          <p class="text-xs text-neutral-400">
            Direção: <span class="text-neutral-200">${director}</span>
          </p>
        </div>

        <!-- Genres -->
        <div class="flex flex-wrap gap-1.5">
          ${genresHtml}
        </div>

        <!-- Synopsis -->
        <p class="text-xs text-neutral-400 leading-relaxed">
          ${synopsis}
        </p>

        <!-- Recommendation Reason -->
        <div class="rounded-xl bg-orange-500/[0.06] border border-orange-500/20 p-3 space-y-1">
          <div class="flex items-center gap-1.5 text-[11px] font-medium text-orange-300">
            <i data-lucide="lightbulb" class="w-3.5 h-3.5 text-orange-400"></i>
            Por que recomendamos
          </div>
          <p class="text-xs text-neutral-300 leading-relaxed">
            ${reason}
          </p>
        </div>

        <!-- Cast, Streaming & Warnings -->
        <div class="mt-auto pt-2 border-t border-white/5 space-y-3">
          ${renderCast(movie.cast)}
          ${renderOptionalBadges(
            "Onde assistir",
            movie.streaming_platforms,
            "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/20"
          )}
          ${renderOptionalBadges(
            "Avisos de conteúdo",
            movie.content_warnings,
            "bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/20"
          )}
        </div>
      </div>
    </article>
  `;
}

function renderRecommendations(recommendationData) {
  const movies = Array.isArray(recommendationData?.movies) ? recommendationData.movies : [];
  const total = recommendationData?.total_recommendations ?? movies.length;

  elements.totalCount.textContent = total;
  elements.moviesGrid.innerHTML = movies.map((movie, index) => createMovieCard(movie, index)).join("");
  elements.resultsSection.classList.remove("hidden");

  if (window.lucide) {
    window.lucide.createIcons();
  }

  elements.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function handleSubmit(event) {
  event.preventDefault();
  hideError();

  const preferences = elements.input.value.trim();
  if (preferences.length < 10) {
    showError("Descreva suas preferências com pelo menos 10 caracteres para que o agente possa fazer uma boa curadoria.");
    elements.input.focus();
    return;
  }

  if (preferences.length > 500) {
    showError("O texto deve ter no máximo 500 caracteres.");
    elements.input.focus();
    return;
  }

  setLoading(true);
  const baseUrl = getApiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/recommendations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ preferences }),
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      const detail = payload?.detail || `Erro HTTP ${response.status} ao consultar a API.`;
      throw new Error(detail);
    }

    if (!payload?.success || !payload?.data) {
      throw new Error(payload?.message || "A API retornou uma resposta inválida.");
    }

    renderRecommendations(payload.data);
  } catch (err) {
    const message =
      err.name === "TypeError"
        ? `Não foi possível conectar em ${baseUrl}. Verifique se o servidor FastAPI está rodando (python main.py).`
        : err.message || "Erro inesperado ao gerar recomendações.";
    showError(message);
  } finally {
    setLoading(false);
  }
}

// Event Listeners
elements.input.addEventListener("input", updateCharCounter);
elements.form.addEventListener("submit", handleSubmit);

elements.clearResultsBtn.addEventListener("click", () => {
  elements.moviesGrid.innerHTML = "";
  elements.resultsSection.classList.add("hidden");
  elements.input.focus();
});

document.querySelectorAll(".prompt-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    elements.input.value = chip.textContent.trim();
    updateCharCounter();
    elements.input.focus();
  });
});

elements.toggleSettingsBtn.addEventListener("click", () => {
  elements.settingsPanel.classList.toggle("hidden");
});

elements.saveApiUrlBtn.addEventListener("click", () => {
  setApiBaseUrl(elements.apiUrlInput.value);
  elements.settingsPanel.classList.add("hidden");
});

// Initialize
elements.apiUrlInput.value = getApiBaseUrl();
updateCharCounter();
checkApiHealth();

if (window.lucide) {
  window.lucide.createIcons();
}
