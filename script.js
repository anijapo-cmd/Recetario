// --- Supabase Config ---
const SUPABASE_URL = 'https://osmgxarjafncrwefgdzw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_6Fe9lZuogRegUTqhDCy3Gw_o8CQltTk';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

document.addEventListener('DOMContentLoaded', () => {
    // --- Global Page Logic ---
    initHamburgerMenu();
    renderDynamicHeader();

    // --- Page Specific Logic ---
    if (document.body.classList.contains('home-page')) {
        if (document.getElementById('searchResults')) {
            initHomeSearch();
        }
        if (document.getElementById('recipeDetailContent')) {
            initRecipeDetail();
        }
    }

    if (document.body.classList.contains('ingreso-page')) {
        initRecipeForm();
    }
});

// --- Common Modules ---

function getMediaType(url) {
    const lower = url.toLowerCase();
    if (lower.match(/\.(jpeg|jpg|gif|png|webp|bmp|svg)$/) || lower.includes('images.unsplash.com')) return 'image';
    if (lower.match(/\.(mp4|webm|ogg|mov)$/)) return 'video';
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
    return 'image'; // Default fallback
}

function getYoutubeId(url) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}


function initHamburgerMenu() {
    const btn = document.getElementById('hamburgerBtn');
    const nav = document.getElementById('mainNav');
    if (btn && nav) {
        btn.addEventListener('click', () => {
            nav.classList.toggle('active');
            btn.classList.toggle('active');
        });
    }
}

async function renderDynamicHeader() {
    const categoryList = document.getElementById('categoryList');
    if (!categoryList) return;

    const { data: recipes, error } = await _supabase.from('recipes').select('type');
    if (error) {
        console.error('Error fetching categories:', error);
        return;
    }

    // Get unique types
    const types = [...new Set(recipes.map(r => r.type).filter(Boolean))];

    categoryList.innerHTML = types.map(type => `
        <li><a href="index.html?type=${encodeURIComponent(type)}">${type}</a></li>
    `).join('');
}

// --- Home Page Module ---

function initHomeSearch() {
    const searchInput = document.getElementById('mainSearch');
    const resultsGrid = document.getElementById('searchResults');

    // Check for URL parameter 'type'
    const urlParams = new URLSearchParams(window.location.search);
    const typeFilter = urlParams.get('type');

    async function doSearch(query = '', type = null) {
        resultsGrid.innerHTML = '<div class="skeleton-results"><div class="skeleton-line large"></div></div>';

        let dbQuery = _supabase.from('recipes').select('*');

        if (type) {
            dbQuery = dbQuery.eq('type', type);
        }

        // Filter in JS for tags to be robust
        const { data: fetchedRecipes, error } = await dbQuery.order('created_at', { ascending: false });

        if (error) {
            resultsGrid.innerHTML = '<p>Error al buscar recetas.</p>';
            return;
        }

        let recipes = fetchedRecipes || [];

        // Filter in JS for tags to be robust
        if (query) {
            const lowerQ = query.toLowerCase();
            recipes = recipes.filter(r =>
                r.name.toLowerCase().includes(lowerQ) ||
                (r.tags && r.tags.some(t => t.toLowerCase().includes(lowerQ)))
            );
        }

        if (recipes.length === 0) {
            resultsGrid.innerHTML = '<p>No se encontraron recetas.</p>';
            return;
        }

        // Render Cards
        resultsGrid.innerHTML = recipes.map(r => `
            <a href="receta.html?id=${r.id}" class="recipe-card">
                <img src="${r.image_url || 'https://via.placeholder.com/400x180'}" alt="${r.name}" class="recipe-card-img">
                <div class="recipe-card-content">
                    <h3 class="recipe-card-title">${r.name}</h3>
                </div>
            </a>
        `).join('');
    }

    // Initial search
    doSearch('', typeFilter);

    // Real-time search with debounce
    let timeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
            doSearch(e.target.value.trim(), typeFilter);
        }, 300);
    });
}

// --- Recipe Detail Module ---

async function initRecipeDetail() {
    const container = document.getElementById('recipeDetailContent');
    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('id');

    if (!id) {
        container.innerHTML = '<h1>Receta no encontrada</h1>';
        return;
    }

    const { data: recipe, error } = await _supabase.from('recipes').select('*').eq('id', id).single();

    if (error || !recipe) {
        container.innerHTML = '<h1>Error al cargar la receta</h1>';
        return;
    }

    // --- Dynamic View/Edit Mode Logic ---
    let currentRecipe = recipe;

    function renderStars(difficulty) {
        const countMap = {
            'Muy facil': 1, 'Muy fácil': 1,
            'Facil': 2, 'Fácil': 2,
            'Medio': 3, 'Media': 3,
            'Dificil': 4, 'Difícil': 4,
            'Muy dificil': 5, 'Muy difícil': 5
        };
        const count = countMap[difficulty] || 0;
        let html = '';
        for (let i = 0; i < 5; i++) {
            html += `<div class="star ${i >= count ? 'empty' : ''}"></div>`;
        }
        return html;
    }

    function renderViewMode() {
        // Update Title
        document.title = `Recetario - ${currentRecipe.name}`;

        container.innerHTML = `
            <div class="recipe-detail-header" style="text-align: center; margin: 1rem 0;">
                <h1 style="font-size: 3rem; color: white;">${currentRecipe.name}</h1>
            </div>
            
            <div class="detail-columns">
                <div class="detail-left">
                    <div class="detail-box">
                        <h2 style="border-bottom: 2px solid var(--primary-color); padding-bottom: 0.5rem; width: fit-content; margin-bottom: 1.5rem;">Ingredientes</h2>
                        <ul style="list-style: disc; padding-left: 1.5rem; line-height: 1.8;">
                            ${(currentRecipe.ingredients || []).map(i => {
            if (typeof i === 'object') {
                return `<li>${i.amount ? i.amount + ' ' : ''}${i.item || i.name || ''}</li>`;
            }
            return `<li>${i}</li>`;
        }).join('')}
                        </ul>
                    </div>
                    
                    <div class="detail-box" style="margin-top: 1.5rem;">
                        <h2 style="border-bottom: 2px solid var(--primary-color); padding-bottom: 0.5rem; width: fit-content; margin-bottom: 1.5rem;">Notas</h2>
                        <div class="detail-notes-text">${currentRecipe.notes || 'Sin notas.'}</div>
                    </div>
                </div>
                
                <div class="detail-right">
                    <!-- Carousel -->
                    <div class="carousel-container">
                        <div class="carousel-track" id="carouselTrack">
                            ${(currentRecipe.media && currentRecipe.media.length > 0 ? currentRecipe.media : [currentRecipe.image_url || 'https://via.placeholder.com/600x400']).map(item => {
            const url = typeof item === 'string' ? item : item.url;
            const type = getMediaType(url);
            let content = '';
            if (type === 'video') {
                content = `
                    <div class="video-wrapper" data-type="video" data-url="${url}">
                        <video src="${url}" muted playsinline></video>
                        <div class="play-button"></div>
                    </div>`;
            } else if (type === 'youtube') {
                const ytId = getYoutubeId(url);
                content = `
                    <div class="video-wrapper" data-type="youtube" data-ytid="${ytId}">
                        <img src="https://img.youtube.com/vi/${ytId}/hqdefault.jpg" alt="Video thumbnail">
                        <div class="play-button"></div>
                    </div>`;
            } else {
                content = `<img src="${url}" alt="${currentRecipe.name}">`;
            }
            return `<div class="carousel-slide">${content}</div>`;
        }).join('')}
                        </div>
                        <div class="carousel-indicators" id="carouselIndicators">
                            ${(currentRecipe.media && currentRecipe.media.length > 0 ? currentRecipe.media : [1]).map((_, idx) => `
                                <div class="carousel-dot ${idx === 0 ? 'active' : ''}" data-index="${idx}"></div>
                            `).join('')}
                        </div>
                    </div>

                    <div class="recipe-meta-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 2rem; margin-bottom: 1.5rem;">
                        <div class="meta-item">
                            <h3 style="color: grey; font-size: 0.9rem; margin-bottom: 0.5rem; text-transform: uppercase;">Tipo de receta</h3>
                            <p style="color: white; font-size: 1.1rem;">${currentRecipe.type || 'N/A'}</p>
                        </div>
                        <div class="meta-item">
                            <h3 style="color: grey; font-size: 0.9rem; margin-bottom: 0.5rem; text-transform: uppercase;">Tiempo de preparación</h3>
                            <p style="color: white; font-size: 1.1rem;">${currentRecipe.time ? currentRecipe.time + ' Minutos' : 'N/A'}</p>
                        </div>
                        <div class="meta-item">
                            <h3 style="color: grey; font-size: 0.9rem; margin-bottom: 0.5rem; text-transform: uppercase;">Dificultad</h3>
                            <div class="stars">${renderStars(currentRecipe.difficulty)}</div>
                        </div>
                        <div class="meta-item">
                            <h3 style="color: grey; font-size: 0.9rem; margin-bottom: 0.5rem; text-transform: uppercase;">Especificaciones</h3>
                            <p style="color: white; font-size: 1.1rem;">${currentRecipe.servings ? currentRecipe.servings + ' Porciones' : 'N/A'}</p>
                        </div>
                    </div>
                </div>

                <div class="detail-box instruction-box" style="grid-column: 1 / -1; margin-top: 1.5rem;">
                    <h2 style="border-bottom: 2px solid var(--primary-color); padding-bottom: 0.5rem; width: fit-content; margin-bottom: 1.5rem;">Paso a paso</h2>
                    <ol style="padding-left: 1.5rem; line-height: 2;">
                        ${(currentRecipe.instructions || []).map(i => `<li>${i.text || i}</li>`).join('')}
                    </ol>
                </div>
                
                <div class="detail-box tags-box" style="grid-column: 1 / -1; margin-top: 1.5rem;">
                   <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                       ${(currentRecipe.tags || []).map(t => `<div class="tag-chip" style="cursor: default;">${t}</div>`).join('')}
                   </div>
                </div>
            </div>
        `;

        // Carousel Logic
        const track = document.getElementById('carouselTrack');
        const dots = document.querySelectorAll('.carousel-dot');
        let currentIndex = 0;

        function updateCarousel(index) {
            currentIndex = index;
            track.style.transform = `translateX(-${currentIndex * 100}%)`;
            dots.forEach(d => d.classList.remove('active'));
            if (dots[currentIndex]) dots[currentIndex].classList.add('active');
        }

        if (track && dots.length > 0) {
            // Dot Navigation
            dots.forEach(dot => {
                dot.addEventListener('click', () => {
                    const index = parseInt(dot.dataset.index);
                    updateCarousel(index);
                });
            });

            // Touch/Swipe Navigation
            let touchStartX = 0;
            let touchEndX = 0;
            const minSwipeDistance = 50; // Threshold for swipe detection

            track.addEventListener('touchstart', (e) => {
                touchStartX = e.changedTouches[0].screenX;
            }, { passive: true });

            track.addEventListener('touchend', (e) => {
                touchEndX = e.changedTouches[0].screenX;
                handleSwipe();
            }, { passive: true });

            function handleSwipe() {
                // Swipe Left -> Next Slide
                if (touchEndX < touchStartX - minSwipeDistance) {
                    if (currentIndex < dots.length - 1) {
                        updateCarousel(currentIndex + 1);
                    }
                }
                // Swipe Right -> Previous Slide
                if (touchEndX > touchStartX + minSwipeDistance) {
                    if (currentIndex > 0) {
                        updateCarousel(currentIndex - 1);
                    }
                }
            }
        }


        // Activate Video Facades
        const videoWrappers = document.querySelectorAll('.video-wrapper');
        videoWrappers.forEach(wrapper => {
            wrapper.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent swipe or other clicks
                const type = wrapper.dataset.type;

                if (type === 'video') {
                    const video = wrapper.querySelector('video');
                    const playBtn = wrapper.querySelector('.play-button');
                    video.controls = true;
                    video.muted = false;
                    video.play();
                    playBtn.remove();
                    wrapper.style.cursor = 'default';
                } else if (type === 'youtube') {
                    const ytId = wrapper.dataset.ytid;
                    // Replace content with iframe
                    wrapper.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytId}?autoplay=1&origin=${window.location.origin}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="width:100%; height:100%;"></iframe>`;
                    wrapper.style.cursor = 'default';
                }
            });
        });

        // Reset Header Actions
        const headerActions = document.getElementById('headerActions');
        headerActions.innerHTML = `
            <button id="modifyBtn" class="btn-modify">Modificar</button>
            <button id="deleteBtn" class="btn-delete">Eliminar</button>
        `;
        document.getElementById('modifyBtn').onclick = renderEditMode;
        document.getElementById('deleteBtn').onclick = () => showDeleteConfirmation(currentRecipe.id);
    }

    async function renderEditMode() {
        // Fetch types for the dropdown
        const { data: typeData } = await _supabase.from('recipes').select('type');
        const availableTypes = [...new Set(typeData.map(r => r.type).filter(Boolean))];

        container.innerHTML = `
            <div class="form-container" style="max-width: 800px; margin: 0 auto; background: var(--card-bg); padding: 2rem; border-radius: var(--radius); border: 1px solid var(--border-color);">
                <div class="form-group">
                    <label>Nombre de la Receta</label>
                    <input type="text" id="editTitle" value="${currentRecipe.name}">
                </div>

                 <div class="form-group">
                    <label>Tipo de Receta</label>
                    <div class="form-control-content">
                        <div class="custom-select-wrapper" id="editCustomSelectWrapper">
                            <div class="custom-select-trigger" id="editCustomSelectTrigger">
                                <span id="editCustomSelectValue">${currentRecipe.type || 'Seleccione un tipo'}</span>
                                <div class="arrow"></div>
                            </div>
                            <div class="custom-options" id="editCustomOptions"></div>
                        </div>
                        <input type="text" id="editTypeInput" class="hidden" placeholder="Nuevo tipo de receta...">
                        <button type="button" id="editToggleTypeBtn" class="btn-secondary" style="margin-top: 0.5rem; width: 100%;">
                            Escribir nuevo tipo
                        </button>
                    </div>
                </div>

                <div class="form-group">
                    <label>Etiquetas</label>
                    <div class="form-control-content">
                        <div class="input-with-action">
                            <input type="text" id="editTagInput" placeholder="Ej: Vegano">
                            <button type="button" id="editAddTagBtn" class="btn-secondary">Agregar</button>
                        </div>
                        <div id="editTagsContainer" class="tags-container"></div>
                        <span id="editTagError" class="error-text" style="color: var(--error-color); font-size: 0.8rem;"></span>
                    </div>
                </div>

                <div class="form-group">
                    <label>Tiempo (min)</label>
                    <input type="number" id="editPrepTime" value="${currentRecipe.time || ''}">
                </div>

                <div class="form-group">
                    <label>Dificultad</label>
                    <select id="editDifficulty">
                        <option value="Muy fácil">Muy fácil</option>
                        <option value="Fácil">Fácil</option>
                        <option value="Medio">Medio</option>
                        <option value="Difícil">Difícil</option>
                        <option value="Muy difícil">Muy difícil</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Porciones</label>
                    <input type="number" id="editServings" value="${currentRecipe.servings || ''}">
                </div>

                <div class="form-group">
                    <label>Ingredientes</label>
                    <div class="form-control-content">
                        <div class="input-with-action">
                            <input type="text" id="editIngredientInput" placeholder="Ej: 2 tazas de harina">
                            <button type="button" id="editAddIngredientBtn" class="btn-secondary">Agregar</button>
                        </div>
                        <ul id="editIngredientsList" class="dynamic-list ingredients-list"></ul>
                        <span id="editIngredientError" class="error-text" style="color: var(--error-color); font-size: 0.8rem;"></span>
                    </div>
                </div>

                <div class="form-group">
                    <label>Instrucciones</label>
                    <div class="form-control-content">
                        <div class="input-with-action">
                            <input type="text" id="editInstructionInput" placeholder="Ingrese instrucción">
                            <button type="button" id="editAddInstructionBtn" class="btn-secondary">Agregar</button>
                        </div>
                        <ol id="editInstructionsList" class="dynamic-list instructions-list"></ol>
                        <span id="editInstructionError" class="error-text" style="color: var(--error-color); font-size: 0.8rem;"></span>
                    </div>
                </div>

                <div class="form-group">
                    <label>Notas</label>
                    <textarea id="editNotes">${currentRecipe.notes || ''}</textarea>
                </div>

                <div class="form-group">
                    <label>Multimedia</label>
                    <div class="form-control-content">
                        <div class="input-with-action">
                            <input type="url" id="editMediaInput" placeholder="URL imagen/video">
                            <button type="button" id="editAddMediaBtn" class="btn-secondary">Añadir</button>
                        </div>
                        <div id="editMediaList" class="media-preview-grid"></div>
                    </div>
                </div>
            </div>
        `;

        // Set difficulty
        document.getElementById('editDifficulty').value = currentRecipe.difficulty;

        // --- Logic Setup ---
        const editTitle = document.getElementById('editTitle');
        const editTags = new Set(currentRecipe.tags || []);
        let editIngredients = [...(currentRecipe.ingredients || []).map(i => typeof i === 'string' ? i : i.item)];
        let editInstructions = [...(currentRecipe.instructions || []).map(i => typeof i === 'string' ? { text: i } : i)];
        let editMedia = [...(currentRecipe.media || [])];
        // Compatibility: if no media but image_url exists, add it
        if (editMedia.length === 0 && currentRecipe.image_url) {
            editMedia.push(currentRecipe.image_url);
        }
        let editSelectedType = currentRecipe.type;

        // Type Selector Logic
        const wrapper = document.getElementById('editCustomSelectWrapper');
        const trigger = document.getElementById('editCustomSelectTrigger');
        const optionsContainer = document.getElementById('editCustomOptions');
        const typeInput = document.getElementById('editTypeInput');
        const toggleBtn = document.getElementById('editToggleTypeBtn');
        const valueSpan = document.getElementById('editCustomSelectValue');

        availableTypes.forEach(t => {
            const div = document.createElement('div');
            div.className = 'custom-option';
            div.textContent = t;
            div.onclick = () => {
                editSelectedType = t;
                valueSpan.textContent = t;
                wrapper.classList.remove('open');
            };
            optionsContainer.appendChild(div);
        });

        trigger.onclick = () => wrapper.classList.toggle('open');
        toggleBtn.onclick = () => {
            if (typeInput.classList.contains('hidden')) {
                typeInput.classList.remove('hidden');
                wrapper.classList.add('hidden');
                toggleBtn.textContent = "Seleccionar existente";
                editSelectedType = ""; // User will type it
            } else {
                typeInput.classList.add('hidden');
                wrapper.classList.remove('hidden');
                toggleBtn.textContent = "Escribir nuevo tipo";
            }
        };

        // Tags Logic
        const tagInput = document.getElementById('editTagInput');
        const tagsContainer = document.getElementById('editTagsContainer');
        const tagError = document.getElementById('editTagError');

        function renderTags() {
            tagsContainer.innerHTML = '';
            editTags.forEach(tag => {
                const chip = document.createElement('div');
                chip.className = 'tag-chip';
                chip.innerHTML = `${tag} <span class="tag-remove">&times;</span>`;
                chip.querySelector('.tag-remove').onclick = () => {
                    editTags.delete(tag);
                    renderTags();
                };
                tagsContainer.appendChild(chip);
            });
        }
        renderTags();

        tagInput.oninput = () => tagError.textContent = "";
        document.getElementById('editAddTagBtn').onclick = () => {
            const val = tagInput.value.trim();
            if (!val) return;
            const formatted = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
            if (editTags.has(formatted)) {
                tagInput.value = '';
                tagError.textContent = `La etiqueta "${formatted}" ya existe.`;
            } else {
                editTags.add(formatted);
                renderTags();
                tagInput.value = '';
            }
        };

        // Ingredients Logic
        const ingInput = document.getElementById('editIngredientInput');
        const ingList = document.getElementById('editIngredientsList');
        const ingError = document.getElementById('editIngredientError');

        function renderIngredients() {
            ingList.innerHTML = editIngredients.map((ing, idx) => `
                <li><span>${ing}</span> <button type="button" class="remove-btn" data-idx="${idx}">&times;</button></li>
            `).join('');
            ingList.querySelectorAll('.remove-btn').forEach(btn => {
                btn.onclick = () => {
                    editIngredients.splice(btn.dataset.idx, 1);
                    renderIngredients();
                };
            });
        }
        renderIngredients();

        ingInput.oninput = () => ingError.textContent = "";
        document.getElementById('editAddIngredientBtn').onclick = () => {
            const val = ingInput.value.trim();
            if (!val) return;
            if (editIngredients.includes(val)) {
                ingInput.value = '';
                ingError.textContent = `El ingrediente ya existe.`;
            } else {
                editIngredients.push(val);
                renderIngredients();
                ingInput.value = '';
            }
        };

        // Instructions Logic
        const insInput = document.getElementById('editInstructionInput');
        const insList = document.getElementById('editInstructionsList');
        const insError = document.getElementById('editInstructionError');

        function renderInstructionsList() {
            insList.innerHTML = editInstructions.map((ins, idx) => `
                <li><span>${ins.text}</span> <button type="button" class="remove-btn" data-idx="${idx}">&times;</button></li>
            `).join('');
            insList.querySelectorAll('.remove-btn').forEach(btn => {
                btn.onclick = () => {
                    editInstructions.splice(btn.dataset.idx, 1);
                    renderInstructionsList();
                };
            });
        }
        renderInstructionsList();

        insInput.oninput = () => insError.textContent = "";
        document.getElementById('editAddInstructionBtn').onclick = () => {
            const val = insInput.value.trim();
            if (!val) return;
            if (editInstructions.some(i => i.text.toLowerCase() === val.toLowerCase())) {
                insInput.value = '';
                insError.textContent = "Instrucción duplicada.";
            } else {
                editInstructions.push({ text: val });
                renderInstructionsList();
                insInput.value = '';
            }
        };

        // Media Logic (Edit Mode)
        const mediaInput = document.getElementById('editMediaInput');
        const mediaList = document.getElementById('editMediaList');
        const addMediaBtn = document.getElementById('editAddMediaBtn');

        function renderEditMedia() {
            mediaList.innerHTML = editMedia.map((url, idx) => {
                const type = getMediaType(url);
                let content = '';
                if (type === 'video') content = `<video src="${url}"></video>`;
                else if (type === 'youtube') content = `<img src="https://img.youtube.com/vi/${getYoutubeId(url)}/0.jpg">`;
                else content = `<img src="${url}">`;

                return `
                    <div class="media-thumbnail-wrapper">
                        ${content}
                        <button type="button" class="media-remove-btn" onclick="removeEditMedia(${idx})">&times;</button>
                    </div>
                `;
            }).join('');
        }

        window.removeEditMedia = (idx) => {
            editMedia.splice(idx, 1);
            renderEditMedia();
        };

        addMediaBtn.onclick = () => {
            const val = mediaInput.value.trim();
            if (!val) return;
            editMedia.push(val);
            renderEditMedia();
            mediaInput.value = '';
        };

        renderEditMedia();



        // Update Header Actions
        const headerActions = document.getElementById('headerActions');
        headerActions.innerHTML = `
            <button id="saveEditBtn" class="btn-modify">Guardar Receta</button>
            <button id="cancelEditBtn" class="btn-delete">Cancelar</button>
        `;

        document.getElementById('cancelEditBtn').onclick = renderViewMode;

        document.getElementById('saveEditBtn').onclick = async () => {
            // Validation
            const title = editTitle.value.trim();
            if (!title) { alert("Ingrese título"); editTitle.focus(); return; }

            const finalType = !typeInput.classList.contains('hidden') ? typeInput.value.trim() : editSelectedType;
            if (!finalType) { alert("Ingrese tipo"); return; }

            if (editTags.size === 0) { alert("Agregue etiquetas"); tagInput.focus(); return; }
            if (!document.getElementById('editPrepTime').value) { alert("Ingrese tiempo"); return; }
            if (!document.getElementById('editServings').value) { alert("Ingrese porciones"); return; }
            if (editIngredients.length === 0) { alert("Agregue ingredientes"); ingInput.focus(); return; }
            if (editInstructions.length === 0) { alert("Agregue instrucciones"); insInput.focus(); return; }

            // Valid Title (check dupes excluding self)
            const formattedTitle = title.charAt(0).toUpperCase() + title.slice(1).toLowerCase();
            const { data: existing } = await _supabase.from('recipes').select('id').ilike('name', formattedTitle).neq('id', currentRecipe.id).single();
            if (existing) { alert("Ya existe otra receta con nombre similar"); editTitle.focus(); return; }

            // Update
            const updates = {
                name: formattedTitle,
                type: finalType,
                tags: Array.from(editTags),
                time: document.getElementById('editPrepTime').value,
                difficulty: document.getElementById('editDifficulty').value,
                servings: document.getElementById('editServings').value,
                notes: document.getElementById('editNotes').value,
                // image_url: Use first media item or empty
                image_url: editMedia.length > 0 ? editMedia[0] : '',
                ingredients: editIngredients.map(i => ({ item: i })),
                instructions: editInstructions,
                media: editMedia,
                image_url: editMedia.length > 0 ? editMedia[0] : '' // Mantain compatibility
            };

            const { data: updated, error } = await _supabase.from('recipes').update(updates).eq('id', currentRecipe.id).select().single();

            if (error) {
                alert("Error al guardar: " + error.message);
            } else {
                currentRecipe = updated;
                renderViewMode();
            }
        };
    }

    renderViewMode();
}

function showDeleteConfirmation(id) {
    const overlay = document.createElement('div');
    overlay.className = 'delete-confirm-overlay';
    overlay.innerHTML = `
        <div class="delete-confirm-box">
            <p>¿Está seguro que desea eliminar esta receta?</p>
            <div class="delete-confirm-actions">
                <button id="confirmYes" class="btn-delete">Sí</button>
                <button id="confirmNo" class="btn-secondary">No</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector('#confirmNo').addEventListener('click', () => {
        overlay.remove();
    });

    overlay.querySelector('#confirmYes').addEventListener('click', async () => {
        const { error } = await _supabase.from('recipes').delete().eq('id', id);
        if (error) {
            alert('Error al eliminar: ' + error.message);
        } else {
            window.location.href = 'index.html';
        }
    });
}

// --- Recipe Form Module (Ingreso) ---

function initRecipeForm() {
    const recipeForm = document.getElementById('recipeForm');
    const titleInput = document.getElementById('recipeTitle');
    const titleError = document.getElementById('titleError');
    const customSelectWrapper = document.getElementById('customTypeSelect');
    const customOptionsContainer = customSelectWrapper.querySelector('.custom-options');
    const customSelectValue = document.getElementById('customSelectValue');
    const customSelectTrigger = customSelectWrapper.querySelector('.custom-select-trigger');
    const typeInput = document.getElementById('recipeTypeInput');
    const addNewTypeBtn = document.getElementById('addNewTypeBtn');
    const toggleTypeBtn = document.getElementById('toggleTypeBtn');

    // --- Name Uniqueness Validation ---
    let isNameValid = true;
    let nameCheckTimeout;

    titleInput.addEventListener('input', () => {
        clearTimeout(nameCheckTimeout);
        const name = titleInput.value.trim();
        if (!name) {
            titleError.textContent = "";
            return;
        }

        nameCheckTimeout = setTimeout(async () => {
            const { data, error } = await _supabase
                .from('recipes')
                .select('id')
                .ilike('name', name)
                .single();

            if (data) {
                isNameValid = false;
                titleError.textContent = "Ya existe una receta con este nombre.";
                titleInput.style.borderColor = "var(--error-color)";
            } else {
                isNameValid = true;
                titleError.textContent = "";
                titleInput.style.borderColor = "";
            }
        }, 500);
    });

    let selectedType = "";
    const existingTypes = new Set();
    const tags = new Set();
    const ingredients = [];
    const instructions = [];
    const media = []; // New media array


    // Setup Type Select
    async function loadTypes() {
        const { data } = await _supabase.from('recipes').select('type');
        const types = [...new Set(data.map(r => r.type).filter(Boolean))];
        types.forEach(t => existingTypes.add(t));
        renderCustomOptions();
    }

    function renderCustomOptions() {
        customOptionsContainer.innerHTML = "";
        existingTypes.forEach(type => {
            const div = document.createElement('div');
            div.className = 'custom-option';
            div.textContent = type;
            div.addEventListener('click', () => {
                selectedType = type;
                customSelectValue.textContent = type;
                customSelectWrapper.classList.remove('open');
            });
            customOptionsContainer.appendChild(div);
        });
    }

    customSelectTrigger.addEventListener('click', () => customSelectWrapper.classList.toggle('open'));

    toggleTypeBtn.addEventListener('click', () => {
        if (typeInput.classList.contains('hidden')) {
            typeInput.classList.remove('hidden');
            addNewTypeBtn.classList.remove('hidden');
            customSelectWrapper.classList.add('hidden');
            toggleTypeBtn.textContent = "Cancelar";
        } else {
            typeInput.classList.add('hidden');
            addNewTypeBtn.classList.add('hidden');
            customSelectWrapper.classList.remove('hidden');
            toggleTypeBtn.textContent = "Añadir";
            typeInput.value = "";
        }
    });

    addNewTypeBtn.addEventListener('click', () => {
        const val = typeInput.value.trim();
        if (val) {
            // Title Case
            const formattedVal = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();

            if (!existingTypes.has(formattedVal)) {
                existingTypes.add(formattedVal);
                renderCustomOptions();
            }

            selectedType = formattedVal;
            customSelectValue.textContent = formattedVal;

            // Return to select mode
            typeInput.classList.add('hidden');
            addNewTypeBtn.classList.add('hidden');
            customSelectWrapper.classList.remove('hidden');
            toggleTypeBtn.textContent = "Añadir";
            typeInput.value = "";
        }
    });

    // Tags/Ingredients/Instructions UI Logic (Similar to before)
    const tagInput = document.getElementById('tagInput');
    const addTagBtn = document.getElementById('addTagBtn');
    const tagsContainer = document.getElementById('tagsContainer');
    const tagError = document.getElementById('tagError');

    tagInput.addEventListener('input', () => { tagError.textContent = ""; });

    addTagBtn.addEventListener('click', () => {
        const val = tagInput.value.trim();
        if (val) {
            // Sentence Case
            const formattedVal = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();

            if (!tags.has(formattedVal)) {
                tags.add(formattedVal);
                const chip = document.createElement('div');
                chip.className = 'tag-chip';
                chip.innerHTML = `${formattedVal} <span class="tag-remove">&times;</span>`;
                chip.querySelector('.tag-remove').addEventListener('click', () => {
                    tags.delete(formattedVal);
                    chip.remove();
                });
                tagsContainer.appendChild(chip);
                tagInput.value = '';
                tagError.textContent = '';
            } else {
                tagInput.value = '';
                tagError.textContent = `La etiqueta "${formattedVal}" ya existe.`;
            }
        }
    });

    const ingredientInput = document.getElementById('ingredientInput');
    const addIngredientBtn = document.getElementById('addIngredientBtn');
    const ingredientsList = document.getElementById('ingredientsList');
    const ingredientError = document.getElementById('ingredientError');

    ingredientInput.addEventListener('input', () => { ingredientError.textContent = ""; });

    addIngredientBtn.addEventListener('click', () => {
        const val = ingredientInput.value.trim();
        if (val) {
            if (!ingredients.includes(val)) {
                ingredients.push(val);
                const li = document.createElement('li');
                li.innerHTML = `<span>${val}</span> <button type="button" class="remove-btn">&times;</button>`;
                li.querySelector('.remove-btn').addEventListener('click', () => {
                    ingredients.splice(ingredients.indexOf(val), 1);
                    li.remove();
                });
                ingredientsList.appendChild(li);
                ingredientInput.value = '';
                ingredientError.textContent = '';
            } else {
                ingredientInput.value = '';
                ingredientError.textContent = `El ingrediente "${val}" ya existe.`;
            }
        }
    });

    const instructionInput = document.getElementById('instructionInput');
    const addInstructionBtn = document.getElementById('addInstructionBtn');
    const instructionsList = document.getElementById('instructionsList');
    const instructionError = document.getElementById('instructionError');

    instructionInput.addEventListener('input', () => { instructionError.textContent = ""; });

    addInstructionBtn.addEventListener('click', () => {
        const val = instructionInput.value.trim();
        if (val) {
            const exists = instructions.some(ins => ins.text.toLowerCase() === val.toLowerCase());
            if (!exists) {
                instructions.push({ text: val });
                renderInstructions();
                instructionInput.value = '';
                instructionError.textContent = '';
            } else {
                instructionInput.value = '';
                instructionError.textContent = `Esta instrucción ya existe.`;
            }
        }
    });

    function renderInstructions() {
        instructionsList.innerHTML = instructions.map((ins, idx) => `
            <li>
                <span>${ins.text}</span>
                <button type="button" class="remove-btn" onclick="removeInstruction(${idx})">&times;</button>
            </li>
        `).join('');
    }

    window.removeInstruction = (idx) => {
        instructions.splice(idx, 1);
        renderInstructions();
    };

    // Media Logic (Create Mode)
    const mediaInput = document.getElementById('mediaUrl');
    const addMediaBtn = document.getElementById('addMediaBtn');
    const mediaListContainer = document.getElementById('mediaList');

    function renderMediaList() {
        mediaListContainer.innerHTML = media.map((url, idx) => {
            const type = getMediaType(url);
            let content = '';
            if (type === 'video') content = `<video src="${url}"></video>`;
            else if (type === 'youtube') content = `<img src="https://img.youtube.com/vi/${getYoutubeId(url)}/0.jpg">`;
            else content = `<img src="${url}">`;

            return `
                <div class="media-thumbnail-wrapper">
                    ${content}
                    <button type="button" class="media-remove-btn" onclick="removeCreateMedia(${idx})">&times;</button>
                </div>
            `;
        }).join('');
    }

    window.removeCreateMedia = (idx) => {
        media.splice(idx, 1);
        renderMediaList();
    };

    addMediaBtn.addEventListener('click', () => {
        const val = mediaInput.value.trim();
        if (!val) return;
        media.push(val);
        renderMediaList();
        mediaInput.value = '';
    });


    // Form Submission
    recipeForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        // --- VALIDATION START ---

        // 1. Title Validation
        if (!titleInput.value.trim()) {
            alert("Debe ingresar el título de la receta.");
            titleInput.focus();
            return;
        }

        // 2. Type Validation
        const isCustomType = !typeInput.classList.contains('hidden');
        if (isCustomType) {
            if (!typeInput.value.trim()) {
                alert("Debe ingresar un tipo de receta.");
                typeInput.focus();
                return;
            }
        } else {
            if (!selectedType) {
                alert("Debe seleccionar un tipo de receta.");
                customSelectTrigger.click(); // Open dropdown to draw attention
                return;
            }
        }

        // 3. Tags Validation
        if (tags.size === 0) {
            alert("Debe agregar al menos una etiqueta.");
            tagInput.focus();
            return;
        }

        // 4. Prep Time Validation
        const prepTimeInput = document.getElementById('prepTime');
        if (!prepTimeInput.value) {
            alert("Debe ingresar el tiempo de preparación.");
            prepTimeInput.focus();
            return;
        }

        // 5. Servings Validation
        const servingsInput = document.getElementById('servings');
        if (!servingsInput.value) {
            alert("Debe ingresar la cantidad de porciones.");
            servingsInput.focus();
            return;
        }

        // 6. Ingredients Validation
        if (ingredients.length === 0) {
            alert("Debe agregar al menos un ingrediente.");
            ingredientInput.focus();
            return;
        }

        // 7. Instructions Validation
        if (instructions.length === 0) {
            alert("Debe agregar al menos una instrucción.");
            instructionInput.focus();
            return;
        }

        // --- VALIDATION END ---

        const name = titleInput.value.trim();
        // Sentence Case
        const formattedName = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();

        // Final Uniqueness Check
        const { data: existing } = await _supabase
            .from('recipes')
            .select('id')
            .ilike('name', formattedName)
            .single();

        if (existing) {
            titleError.textContent = "Lo siento, ya existe una receta con este nombre.";
            titleInput.style.borderColor = "var(--error-color)";
            titleInput.focus();
            return;
        }

        const payload = {
            name: formattedName,
            type: isCustomType ? typeInput.value.trim() : selectedType,
            time: document.getElementById('prepTime').value,
            difficulty: document.getElementById('difficulty').value,
            servings: document.getElementById('servings').value,
            notes: document.getElementById('notes').value,
            ingredients: ingredients.map(i => ({ item: i })),
            instructions: instructions.map(i => ({ text: i.text || i })),
            tags: Array.from(tags),
            image_url: media.length > 0 ? media[0] : '', // Compatibility
            media: media // New field
        };

        const { error } = await _supabase.from('recipes').insert([payload]);

        if (error) {
            alert('Error al guardar la receta: ' + error.message);
        } else {
            alert('Receta guardada con éxito!');
            window.location.href = 'index.html';
        }
    });

    loadTypes();
}
