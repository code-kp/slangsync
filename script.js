const API = "https://api.urbandictionary.com/v0/define?term=";
const AUTOCOMPLETE_API = "https://api.urbandictionary.com/v0/autocomplete?term=";
const trending = ["rizz", "slay", "sus", "bet", "mid", "cap", "vibe", "drip", "ghosting", "simp"];

let favorites = JSON.parse(localStorage.getItem("fav") || "[]");
let currentFlashIndex = 0;
let flashCards = [];
let isDragging = false;
let startX = 0;
let currentX = 0;
let startY = 0;
let debounceTimer;
let currentY = 0;

// Theme toggle
function toggleTheme() {
  document.body.classList.toggle("light");
  // Haptic feedback
  if (navigator.vibrate) {
    navigator.vibrate(50);
  }
}

// Region filter (basic keyword mapping)
function matchesRegion(text) {
  const selected = [...document.getElementById("region").selectedOptions].map(o => o.value);
  if (selected.includes("all") || selected.length === 0) return true;

  return selected.some(r => {
    if (r === "uk") return text.includes("mate") || text.includes("bloody");
    if (r === "us") return text.includes("bro") || text.includes("dude");
    if (r === "india") return text.includes("yaar") || text.includes("bhai");
  });
}

// Fetch
async function fetchWord(word) {
  const res = await fetch(API + word);
  const data = await res.json();
  return data.list;
}

// Similar words (smarter)
function extractSimilar(def) {
  return [...new Set(def.match(/\b[a-z]{4,}\b/gi) || [])].slice(0, 5);
}

// Card UI
function createCard(item) {
  if (!matchesRegion(item.definition)) return null;

  const div = document.createElement("div");
  div.className = "card";

  const sim = extractSimilar(item.definition)
    .map(w => `<span onclick="searchWord('${w}')">${w}</span>`).join("");

  const fav = favorites.includes(item.word);

  div.innerHTML = `
    <div class="word">${item.word}
      <span class="favorite" onclick="toggleFav('${item.word}')">
        ${fav ? "❤️" : "🤍"}
      </span>
    </div>
    <div>${item.definition}</div>
    <div class="example">${item.example || ""}</div>
    <div class="similar">${sim}</div>
  `;

  return div;
}

// Search
async function searchWord(word) {
  document.getElementById("results").innerHTML = "Loading...";
  const data = await fetchWord(word);

  const container = document.getElementById("results");
  container.innerHTML = "";

  data.forEach(item => {
    const card = createCard(item);
    if (card) container.appendChild(card);
  });
}

// Favorites
function toggleFav(word) {
  if (favorites.includes(word)) {
    favorites = favorites.filter(w => w !== word);
  } else {
    favorites.push(word);
  }
  localStorage.setItem("fav", JSON.stringify(favorites));
  renderFavorites();
  // Haptic feedback
  if (navigator.vibrate) {
    navigator.vibrate(100);
  }
}

// Render favorites
async function renderFavorites() {
  const container = document.getElementById("favorites");
  container.innerHTML = "";

  for (let word of favorites) {
    const data = await fetchWord(word);
    if (data[0]) {
      const card = createCard(data[0]);
      if (card) container.appendChild(card);
    }
  }
}

// Flashcards with swipe
async function loadFlash() {
  const container = document.getElementById("flash");

  for (let word of trending) {
    const data = await fetchWord(word);
    if (data[0]) {
      const div = document.createElement("div");
      div.className = "flash";
      div.innerHTML = `
        <b>${word}</b>
        <p>${data[0].definition.substring(0, 80)}...</p>
      `;
      div.addEventListener('click', () => searchWord(word));
      flashCards.push(div);
      container.appendChild(div);
    }
  }

  updateFlashStack();
  addSwipeListeners();
}

function updateFlashStack() {
  flashCards.forEach((card, index) => {
    if (index === currentFlashIndex) {
      card.style.transform = 'scale(1) rotate(0deg)';
      card.style.zIndex = 10;
    } else if (index === currentFlashIndex + 1) {
      card.style.transform = 'scale(0.95) rotate(2deg)';
      card.style.zIndex = 9;
    } else if (index === currentFlashIndex + 2) {
      card.style.transform = 'scale(0.9) rotate(-2deg)';
      card.style.zIndex = 8;
    } else {
      card.style.display = 'none';
    }
  });
}

function addSwipeListeners() {
  const container = document.getElementById("flash");
  const currentCard = flashCards[currentFlashIndex];

  if (!currentCard) return;

  // Touch events
  currentCard.addEventListener('touchstart', handleStart, { passive: false });
  currentCard.addEventListener('touchmove', handleMove, { passive: false });
  currentCard.addEventListener('touchend', handleEnd, { passive: false });

  // Mouse events for desktop
  currentCard.addEventListener('mousedown', handleStart);
  currentCard.addEventListener('mousemove', handleMove);
  currentCard.addEventListener('mouseup', handleEnd);
  currentCard.addEventListener('mouseleave', handleEnd);
}

function handleStart(e) {
  isDragging = true;
  startX = e.type.includes('mouse') ? e.clientX : e.touches[0].clientX;
  startY = e.type.includes('mouse') ? e.clientY : e.touches[0].clientY;
  currentX = startX;
  currentY = startY;

  const currentCard = flashCards[currentFlashIndex];
  currentCard.style.transition = 'none';
}

function handleMove(e) {
  if (!isDragging) return;

  e.preventDefault();
  currentX = e.type.includes('mouse') ? e.clientX : e.touches[0].clientX;
  currentY = e.type.includes('mouse') ? e.clientY : e.touches[0].clientY;

  const deltaX = currentX - startX;
  const deltaY = currentY - startY;
  const rotate = deltaX * 0.1;

  const currentCard = flashCards[currentFlashIndex];
  currentCard.style.transform = `translate(${deltaX}px, ${deltaY}px) rotate(${rotate}deg) scale(1)`;
}

function handleEnd(e) {
  if (!isDragging) return;

  isDragging = false;
  const deltaX = currentX - startX;
  const deltaY = currentY - startY;
  const currentCard = flashCards[currentFlashIndex];

  currentCard.style.transition = 'transform 0.5s ease-out';

  if (Math.abs(deltaX) > 100 && Math.abs(deltaX) > Math.abs(deltaY)) {
    // Swipe
    if (deltaX > 0) {
      // Swipe right - favorite
      toggleFav(trending[currentFlashIndex]);
      currentCard.classList.add('swipe-right');
    } else {
      // Swipe left - next
      currentCard.classList.add('swipe-left');
    }

    setTimeout(() => {
      currentFlashIndex++;
      if (currentFlashIndex >= flashCards.length) {
        currentFlashIndex = 0;
      }
      updateFlashStack();
      addSwipeListeners();
    }, 500);
  } else {
    // Reset position
    currentCard.style.transform = 'scale(1) rotate(0deg)';
  }
}

// Search input
const searchInput = document.getElementById("search");
searchInput.addEventListener("input", debounceSuggestions);
searchInput.addEventListener("keypress", e => {
  if (e.key === "Enter") {
    hideSuggestions();
    searchWord(e.target.value);
  }
});
searchInput.addEventListener("blur", () => {
  setTimeout(hideSuggestions, 150); // Delay to allow click
});

// Debounced suggestions
function debounceSuggestions() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(fetchSuggestions, 300);
}

// Fetch suggestions
async function fetchSuggestions() {
  const query = document.getElementById("search").value.trim();
  if (query.length < 2) {
    hideSuggestions();
    return;
  }

  try {
    const res = await fetch(AUTOCOMPLETE_API + encodeURIComponent(query));
    const data = await res.json();
    displaySuggestions(data);
  } catch (error) {
    console.error('Error fetching suggestions:', error);
    hideSuggestions();
  }
}

// Display suggestions
function displaySuggestions(data) {
  const suggestionsDiv = document.getElementById("suggestions");
  suggestionsDiv.innerHTML = "";

  if (!data || data.length === 0) {
    hideSuggestions();
    return;
  }

  data.slice(0, 5).forEach(term => {
    const div = document.createElement("div");
    div.className = "suggestion-item";
    div.textContent = term;
    div.onclick = () => selectSuggestion(term);
    suggestionsDiv.appendChild(div);
  });

  suggestionsDiv.style.display = "block";
}

// Hide suggestions
function hideSuggestions() {
  document.getElementById("suggestions").style.display = "none";
}

// Select suggestion
function selectSuggestion(term) {
  document.getElementById("search").value = term;
  hideSuggestions();
  searchWord(term);
}

// Navigation
function initNavigation() {
  const navBtns = document.querySelectorAll('.nav-btn');
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const screen = btn.dataset.screen;
      switchScreen(screen);
    });
  });
  switchScreen('flashcards'); // Default
}

function switchScreen(screenName) {
  // Hide all screens
  document.querySelectorAll('.screen').forEach(screen => {
    screen.classList.remove('active');
  });
  // Show selected screen
  const targetScreen = document.querySelector(`.screen[data-screen="${screenName}"]`);
  if (targetScreen) {
    targetScreen.classList.add('active');
  }
  // Update nav buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  const activeBtn = document.querySelector(`.nav-btn[data-screen="${screenName}"]`);
  if (activeBtn) {
    activeBtn.classList.add('active');
  }
}

// Offline cache (basic)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// Init
initNavigation();
loadFlash();
renderFavorites();