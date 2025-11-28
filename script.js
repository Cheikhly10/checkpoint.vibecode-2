    /* =====================================================
    Boutique complète: produits (API), panier, toasts,
    recherche, catégories, pagination, compte local, UI
    ===================================================== */

    /* --------------------
    Sélecteurs principaux
    -------------------- */
    const gallery = document.getElementById('gallery');
    const loader = document.getElementById('loader');
    const empty = document.getElementById('empty');
    const paginationEl = document.getElementById('pagination');
    const searchInput = document.getElementById('searchInput');
    const categoryBadges = document.getElementById('categoryBadges');
    
    const cartCountEl = document.getElementById('cartCount');
    const cartPanel = document.getElementById('cartPanel');
    const cartItemsEl = document.getElementById('cartItems');
    const cartTotalEl = document.getElementById('cartTotal');
    const cartMetaCount = document.getElementById('cartMetaCount');
    
    const openCartBtn = document.getElementById('openCart');
    const closeCartBtn = document.getElementById('closeCart');
    const overlay = document.getElementById('overlay');
    const toasts = document.getElementById('toasts');
    
    const themeToggle = document.getElementById('themeToggle');
    
    const authPanel = document.getElementById('authPanel');
    const openAuth = document.getElementById('openAuth');
    const closeAuth = document.getElementById('closeAuth');
    const authForm = document.getElementById('authForm');
    const authTitle = document.getElementById('authTitle');
    const toggleAuthMode = document.getElementById('toggleAuthMode');
    const authMsg = document.getElementById('authMsg');
    const demoLogin = document.getElementById('demoLogin');
    const authSubmit = document.getElementById('authSubmit');
    
    const toastsQueue = [];
    
    /* --------------------
        Config pagination
        -------------------- */
    const PAGE_SIZE = 6;
    let currentPage = 1;
    let allProducts = [];     // produits récupérés
    let filtered = [];        // produits après filtres/recherche
    let categories = [];      // catégories disponibles
    let selectedCategory = null;
    
    /* --------------------
        Panier (localStorage)
        -------------------- */
    let cart = JSON.parse(localStorage.getItem('cart_v2')) || [];
    
    /* --------------------
        Auth (localStorage simple)
        -------------------- */
    let users = JSON.parse(localStorage.getItem('users_v2')) || [];
    let authUser = JSON.parse(localStorage.getItem('auth_v2')) || null;
    updateAuthUI();
    
    /* --------------------
        UTILITAIRES
        -------------------- */
    function formatPrice(p){ return Number(p).toFixed(2) + ' €' }
    function saveCart(){ localStorage.setItem('cart_v2', JSON.stringify(cart)) }
    function saveUsers(){ localStorage.setItem('users_v2', JSON.stringify(users)) }
    function saveAuth(){ localStorage.setItem('auth_v2', JSON.stringify(authUser)) }
    
    /* --------------------
        TOAST (notifications)
        -------------------- */
    function showToast(msg, timeout = 3000){
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = msg;
        toasts.appendChild(el);
        setTimeout(()=>{ el.style.opacity = '0'; el.addEventListener('transitionend', ()=>el.remove()) }, timeout);
    }
    
    /* --------------------
        FETCH PRODUITS (FakeStoreAPI)
        - si l'API n'est pas dispo on gère l'erreur
        -------------------- */
    async function fetchProducts(){
        loader.hidden = false;
        gallery.innerHTML = '';
        try {
        const res = await fetch('https://fakestoreapi.com/products');
        if(!res.ok) throw new Error('Erreur réseau');
        const data = await res.json();
        allProducts = data;
        categories = Array.from(new Set(data.map(d => d.category))).sort();
        initCategories();
        applyFilters();
        loader.hidden = true;
        showToast('Produits chargés');
        } catch (err){
        loader.textContent = 'Impossible de charger les produits. (Vérifie ta connexion)';
        console.error(err);
        showToast('Erreur chargement produits', 4000);
        // fallback: créer 6 produits de démonstration
        allProducts = createFallbackProducts();
        categories = Array.from(new Set(allProducts.map(d => d.category))).sort();
        initCategories();
        applyFilters();
        }
    }
    
    /* fallback si API indisponible */
    function createFallbackProducts(){
        return [
        {id:1,title:'Casque Démo',price:89.99,description:'Casque audio faux',category:'Électronique',image:'https://picsum.photos/seed/1/400/300'},
        {id:2,title:'Montre Démo',price:129.50,description:'Montre connectée',category:'Wearables',image:'https://picsum.photos/seed/2/400/300'},
        {id:3,title:'Sac Démo',price:49.00,description:'Sac en toile',category:'Sacs',image:'https://picsum.photos/seed/3/400/300'},
        {id:4,title:'Lampe Démo',price:29.99,description:'Lampe design',category:'Maison',image:'https://picsum.photos/seed/4/400/300'},
        {id:5,title:'Chaussures Demo',price:79.90,description:'Sneakers',category:'Chaussures',image:'https://picsum.photos/seed/5/400/300'},
        {id:6,title:'T-shirt Demo',price:19.99,description:'Coton bio',category:'Vêtements',image:'https://picsum.photos/seed/6/400/300'},
        {id:7,title:'Lunettes Demo',price:59.90,description:'Lunettes stylées',category:'Accessoires',image:'https://picsum.photos/seed/7/400/300'}
        ];
    }
    
    /* --------------------
        CATEGORIES / BADGES
        -------------------- */
    function initCategories(){
        categoryBadges.innerHTML = '';
        // badge "Tous"
        const allBtn = document.createElement('button');
        allBtn.className = 'badge' + (!selectedCategory ? ' active' : '');
        allBtn.textContent = 'Tous';
        allBtn.setAttribute('role','listitem');
        allBtn.onclick = ()=>{
        selectedCategory = null;
        applyFilters();
        }
        categoryBadges.appendChild(allBtn);
    
        categories.forEach(cat=>{
        const btn = document.createElement('button');
        btn.className = 'badge' + (selectedCategory===cat ? ' active' : '');
        btn.textContent = cat;
        btn.setAttribute('role','listitem');
        btn.onclick = ()=>{
            selectedCategory = selectedCategory===cat ? null : cat;
            applyFilters();
        }
        categoryBadges.appendChild(btn);
        });
    }
    
    /* --------------------
        RECHERCHE & FILTRE
        -------------------- */
    searchInput.addEventListener('input', ()=>{
        currentPage = 1;
        applyFilters();
    });
    
    function applyFilters(){
        const q = searchInput.value.trim().toLowerCase();
        filtered = allProducts.filter(p=>{
        const matchesCategory = selectedCategory ? p.category === selectedCategory : true;
        const matchesQuery = q ? (p.title.toLowerCase().includes(q) || (p.description && p.description.toLowerCase().includes(q))) : true;
        return matchesCategory && matchesQuery;
        });
        renderPage();
        updateBadgesUI();
    }
    
    /* --------------------
        PAGINATION / RENDER
        -------------------- */
    function renderPage(){
        gallery.innerHTML = '';
        const total = filtered.length;
        if(total === 0){
        empty.hidden = false;
        paginationEl.innerHTML = '';
        return;
        } else {
        empty.hidden = true;
        }
    
        const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
        currentPage = Math.min(currentPage, pages);
    
        const start = (currentPage - 1) * PAGE_SIZE;
        const pageItems = filtered.slice(start, start + PAGE_SIZE);
    
        pageItems.forEach((p, i) => {
        const art = document.createElement('article');
        art.className = 'card';
        art.style.animationDelay = (i * 70) + 'ms';
        art.innerHTML = `
            <div class="card-media"><img loading="lazy" src="${p.image}" alt="${escapeHtml(p.title)}" /></div>
            <div class="card-body">
            <h3 title="${escapeHtml(p.title)}">${truncate(p.title,50)}</h3>
            <p>${truncate(p.description || '', 90)}</p>
            <div class="card-meta">
                <div class="price">${formatPrice(p.price)}</div>
                <div>
                <div class="card-actions">
                    <button class="btn btn-small add-cart" data-id="${p.id}">Ajouter</button>
                    <button class="btn btn-small" data-id="${p.id}" aria-label="Voir">Voir</button>
                </div>
                </div>
            </div>
            </div>
        `;
        gallery.appendChild(art);
        });
    
        renderPagination(pages);
    }
    
    /* pagination buttons */
    function renderPagination(pages){
        paginationEl.innerHTML = '';
        if(pages <= 1) return;
        for(let i=1;i<=pages;i++){
        const btn = document.createElement('button');
        btn.className = 'page-btn' + (i===currentPage ? ' active' : '');
        btn.textContent = i;
        btn.onclick = ()=>{ currentPage = i; renderPage(); window.scrollTo({top:200, behavior:'smooth'}); }
        paginationEl.appendChild(btn);
        }
    }
    
    /* --------------------
        HELPERS
        -------------------- */
    function truncate(s,n){ return s.length>n ? s.slice(0,n-1)+'…' : s }
    function escapeHtml(s){ return String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])) }
    
    /* --------------------
        GESTION PANIER
        -------------------- */
    function updateCartUI(){
        // count and total
        const totalCount = cart.reduce((s,i)=>s+i.qty,0);
        const totalPrice = cart.reduce((s,i)=>s + i.qty * i.price,0);
    
        cartCountEl.textContent = totalCount;
        cartMetaCount.textContent = totalCount;
        cartTotalEl.textContent = formatPrice(totalPrice);
        saveCart();
    
        // render items
        cartItemsEl.innerHTML = '';
        if(cart.length === 0){
        cartItemsEl.innerHTML = '<p style="color:var(--muted)">Panier vide.</p>';
        return;
        }
    
        cart.forEach(item=>{
        const d = document.createElement('div');
        d.className = 'cart-item';
        d.innerHTML = `
            <img src="${item.img}" alt="${escapeHtml(item.title)}" />
            <div>
            <strong style="display:block">${truncate(item.title,45)}</strong>
            <small style="color:var(--muted)">${formatPrice(item.price)}</small>
            <div class="qty-controls" data-id="${item.id}">
                <button class="dec" aria-label="Réduire quantité">-</button>
                <span>${item.qty}</span>
                <button class="inc" aria-label="Augmenter quantité">+</button>
            </div>
            <div style="margin-top:.5rem">
                <button class="remove-btn" data-id="${item.id}">Retirer</button>
            </div>
            </div>
        `;
        cartItemsEl.appendChild(d);
        });
    }
    
    /* add to cart by id (safe) */
    function addToCartById(id){
        const prod = allProducts.find(p=>p.id===Number(id));
        if(!prod) return showToast('Produit introuvable');
        const found = cart.find(i=>i.id===prod.id);
        if(found) found.qty++;
        else cart.push({ id: prod.id, title: prod.title, price: prod.price, img: prod.image, qty: 1 });
        updateCartUI();
        showToast('Ajouté au panier');
    }
    
    /* event delegation for add/remove/qty */
    document.body.addEventListener('click', (e)=>{
        if(e.target.matches('.add-cart')){
        const id = e.target.dataset.id;
        addToCartById(id);
        } else if(e.target.matches('.remove-btn')){
        const id = Number(e.target.dataset.id);
        cart = cart.filter(i=>i.id !== id);
        updateCartUI();
        showToast('Article retiré');
        } else if(e.target.matches('.qty-controls .dec') || e.target.matches('.qty-controls .inc')){
        const parent = e.target.closest('.qty-controls');
        const id = Number(parent.dataset.id);
        const item = cart.find(i=>i.id===id);
        if(!item) return;
        if(e.target.classList.contains('dec')) item.qty = Math.max(0, item.qty - 1);
        else item.qty++;
        cart = cart.filter(i=>i.qty>0);
        updateCartUI();
        } else if(e.target.id === 'clearCartBtn'){
        cart = [];
        updateCartUI();
        showToast('Panier vidé');
        } else if(e.target.id === 'checkoutBtn'){
        if(!authUser) return showToast('Connecte-toi pour passer commande');
        if(cart.length===0) return showToast('Panier vide');
        // simulate checkout
        showToast('Commande passée — merci !', 4000);
        cart = [];
        updateCartUI();
        closeCart();
        } else if(e.target.matches('.card-actions button[data-id]') && e.target.textContent.trim() === 'Voir'){
        // Could open a detail modal — for simplicity show toast
        showToast('Visualisation rapide indisponible (démo).');
        }
    });
    
    /* --------------------
        PANEL / OVERLAY HANDLERS
        -------------------- */
    openCartBtn.addEventListener('click', ()=>{
        cartPanel.classList.add('open');
        overlay.classList.add('show');
        openCartBtn.setAttribute('aria-expanded','true');
        cartPanel.setAttribute('aria-hidden','false');
    });
    closeCartBtn.addEventListener('click', closeCart);
    overlay.addEventListener('click', ()=>{
        closeCart();
        closeAuthPanel();
    });
    
    function closeCart(){
        cartPanel.classList.remove('open');
        overlay.classList.remove('show');
        openCartBtn.setAttribute('aria-expanded','false');
        cartPanel.setAttribute('aria-hidden','true');
    }
    
    /* --------------------
        THEME
        -------------------- */
    function applyTheme(theme){
        document.documentElement.setAttribute('data-theme', theme);
        themeToggle.setAttribute('aria-checked', theme==='dark');
        themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
        localStorage.setItem('theme_v2', theme);
    }
    function loadTheme(){
        const saved = localStorage.getItem('theme_v2');
        if(saved) applyTheme(saved);
        else{
        const prefers = window.matchMedia && window.matchMedia('(prefers-color-scheme:dark)').matches;
        applyTheme(prefers ? 'dark' : 'light');
        }
    }
    themeToggle.addEventListener('click', ()=>{
        const curr = document.documentElement.getAttribute('data-theme');
        applyTheme(curr === 'dark' ? 'light' : 'dark');
    });
    loadTheme();
    
    /* --------------------
        AUTH (inscription / connexion simple local)
        -------------------- */
    let authMode = 'login'; // or 'register'
    function updateAuthUI(){
        if(authUser){
        openAuth.textContent = 'Hello, ' + (authUser.email.split('@')[0]);
        openAuth.setAttribute('aria-label','Compte connecté');
        } else {
        openAuth.textContent = '🔐 Connexion';
        openAuth.setAttribute('aria-label','Ouvrir authentification');
        }
    }
    openAuth.addEventListener('click', ()=>{
        openAuthPanel();
    });
    closeAuth.addEventListener('click', closeAuthPanel);
    toggleAuthMode.addEventListener('click', ()=>{
        authMode = authMode === 'login' ? 'register' : 'login';
        authTitle.textContent = authMode === 'login' ? 'Connexion' : 'Créer un compte';
        authSubmit.textContent = authMode === 'login' ? 'Se connecter' : 'S\'inscrire';
        toggleAuthMode.textContent = authMode === 'login' ? 'Créer un compte' : 'Déjà un compte ?';
        authMsg.textContent = '';
    });
    authForm.addEventListener('submit', (ev)=>{
        ev.preventDefault();
        const email = document.getElementById('email').value.trim().toLowerCase();
        const password = document.getElementById('password').value;
        if(!email || !password) return authMsg.textContent = 'Remplis tous les champs';
        if(authMode === 'login'){
        const u = users.find(u=>u.email === email && u.password === password);
        if(u){ authUser = {email}; saveAuth(); updateAuthUI(); authMsg.textContent = 'Connecté'; showToast('Connecté'); closeAuthPanel(); }
        else authMsg.textContent = 'Identifiants incorrects';
        } else {
        if(users.find(u=>u.email === email)) return authMsg.textContent = 'Email déjà utilisé';
        users.push({email, password});
        saveUsers();
        authMsg.textContent = 'Compte créé — connecte-toi';
        }
    });
    demoLogin.addEventListener('click', ()=>{
        const demo = { email:'demo@demo.com', password:'demopass' };
        if(!users.find(u=>u.email===demo.email)) { users.push(demo); saveUsers(); }
        authUser = { email: demo.email }; saveAuth(); updateAuthUI(); showToast('Connecté en démo'); closeAuthPanel();
    });
    
    function openAuthPanel(){
        authPanel.classList.add('open');
        overlay.classList.add('show');
        authPanel.setAttribute('aria-hidden','false');
    }
    function closeAuthPanel(){
        authPanel.classList.remove('open');
        overlay.classList.remove('show');
        authPanel.setAttribute('aria-hidden','true');
    }
    
    /* --------------------
        BADGES UI after apply
        -------------------- */
    function updateBadgesUI(){
        Array.from(categoryBadges.querySelectorAll('.badge')).forEach(btn=>{
        const text = btn.textContent;
        const isAll = text === 'Tous';
        if((isAll && !selectedCategory) || (!isAll && text === selectedCategory)) btn.classList.add('active');
        else btn.classList.remove('active');
        });
    }
    
    /* --------------------
        INIT & EVENTS
        -------------------- */
    function init(){
        fetchProducts();
        updateCartUI();
    
        // pagination / keyboard accessibility for pagination handled with buttons
    
        // keyboard: close panels with Esc
        document.addEventListener('keydown', (e)=>{
        if(e.key === 'Escape'){ closeCart(); closeAuthPanel(); }
        });
    
        // event: delegate add-to-cart from keyboard or click (already managed)
        // observe search debounce
        let debounce;
        searchInput.addEventListener('input', ()=>{ clearTimeout(debounce); debounce = setTimeout(()=>{ currentPage=1; applyFilters() }, 270); });
    
        // initial: render cart UI
        updateCartUI();
    }
    
    /* --------------------
        small helpers & start
        -------------------- */
    init();
    
    /* ============================
        NOTE: For production you would:
        - use a real backend for auth & orders
        - use secure password storage (never in localStorage)
        - validate server-side and handle stock
        This demo keeps everything client-side as requested.
        ============================ */   