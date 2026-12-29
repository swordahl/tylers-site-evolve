
const params = new URLSearchParams(window.location.search);
const editMode = params.get("edit") === "true";

if (editMode) {
    document.body.classList.add("edit-mode");
}


/* ============================= */
/* LOAD LAYOUT */
/* ============================= */

async function loadLayout() {
    try {
        const res = await fetch("/content/shop/layout.json");
        const layout = await res.json();

        Object.keys(layout).forEach(id => {
            const el = document.querySelector(`[data-id="${id}"]`);
            if (!el) return;

            Object.assign(el.style, layout[id]);
        });

    } catch (e) {
        console.log("layout not found");
    }
}

loadLayout();


/* ============================= */
/* LOAD SHOP ITEMS */
/* ============================= */

let relics = [];

const endpoint = "/.netlify/functions/create-checkout";
let loading = false;
async function loadShop() {
    if (loading) return;
    loading = true;
    try {
        const res = await fetch(endpoint, {cache: "no-store"});
        if (!res.ok) throw new Error("Inventory unavailable");
        const data = await res.json();

        if (!Array.isArray(data.items)) throw new Error("Invalid inventory");
        if (relics.length && JSON.stringify(data.items) === JSON.stringify(relics)) return;

        relics = data.items;

        renderShop();

    } catch (e) {
        relics = [];
        document.getElementById("shopList").textContent = "Shop temporarily unavailable. Retrying…";
    } finally {
        loading = false;
    }
}

loadShop();
window.addEventListener("pageshow", loadShop);
setInterval(() => { if (!document.hidden) loadShop(); }, 30000);
if (params.has("returned")) {
    const note = document.createElement("p");
    note.textContent = "Inventory updates after Stripe confirms payment. Check your email for your receipt.";
    document.getElementById("shopList").before(note);
}


/* ============================= */
/* IMAGE GALLERY */
/* ============================= */

let galleryImages = [];
let galleryIndex = 0;

function openGallery(images) {

    galleryImages = images.filter(Boolean);
    galleryIndex = 0;

    if (!galleryImages.length) return;

    let viewer = document.getElementById("shopGallery");

    if (!viewer) {

        viewer = document.createElement("div");
        viewer.id = "shopGallery";

        viewer.style.cssText = `
            position:fixed;
            inset:0;
            background:rgba(0,0,0,.95);
            z-index:999999;
            display:flex;
            align-items:center;
            justify-content:center;
        `;

        viewer.innerHTML = `
            <button id="galleryClose" style="position:absolute;top:20px;right:25px;color:white;background:none;border:none;font-size:36px;cursor:pointer;">&times;</button>
            <button id="galleryPrev" style="position:absolute;left:20px;color:white;background:none;border:none;font-size:36px;cursor:pointer;">&#10094;</button>
            <img id="galleryImage" style="max-width:90vw;max-height:85vh;object-fit:contain;">
            <button id="galleryNext" style="position:absolute;right:20px;color:white;background:none;border:none;font-size:36px;cursor:pointer;">&#10095;</button>
            <div id="galleryCount" style="position:absolute;bottom:20px;color:white;font-size:13px;"></div>
        `;

        document.body.appendChild(viewer);

        document.getElementById("galleryClose").onclick = closeGallery;
        document.getElementById("galleryPrev").onclick = () => changeGallery(-1);
        document.getElementById("galleryNext").onclick = () => changeGallery(1);

        viewer.onclick = (e) => {
            if (e.target === viewer) closeGallery();
        };

    }

    viewer.style.display = "flex";

    updateGallery();
}

function updateGallery() {

    const viewer = document.getElementById("shopGallery");

    viewer.querySelector("#galleryImage").src = galleryImages[galleryIndex];

    viewer.querySelector("#galleryCount").textContent =
        `${galleryIndex + 1} / ${galleryImages.length}`;

    viewer.querySelector("#galleryPrev").style.display =
        galleryImages.length > 1 ? "block" : "none";

    viewer.querySelector("#galleryNext").style.display =
        galleryImages.length > 1 ? "block" : "none";
}

function changeGallery(direction) {

    galleryIndex =
        (galleryIndex + direction + galleryImages.length)
        % galleryImages.length;

    updateGallery();
}

function closeGallery() {

    const viewer = document.getElementById("shopGallery");

    if (viewer) viewer.style.display = "none";
}

document.addEventListener("keydown", (e) => {

    const viewer = document.getElementById("shopGallery");

    if (!viewer || viewer.style.display === "none") return;

    if (e.key === "Escape") closeGallery();
    if (e.key === "ArrowRight") changeGallery(1);
    if (e.key === "ArrowLeft") changeGallery(-1);

});


/* ============================= */
/* STRIPE CHECKOUT */
/* ============================= */

async function buyRelic(id, button) {
    button.disabled = true;
    try {
        const res = await fetch(endpoint, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({id})
        });
        if (res.status === 409) {
            alert("This piece is already reserved or sold.");
            return;
        }
        if (!res.ok) throw new Error();
        const {url} = await res.json();
        if (!url) throw new Error();
        window.location.assign(url);
    } catch {
        alert("Checkout is unavailable. Please try again later.");
    } finally {
        button.disabled = false;
        loadShop();
    }
}


/* ============================= */
/* DESKTOP RELIC RENDER */
/* ============================= */

function renderShop() {

    const shop = document.getElementById("shopList");

    if (!shop) return;

    shop.innerHTML = "";

    relics.forEach((item, index) => {

        const article = document.createElement("article");
        article.className = "shop-item";

        const unavailable = item.state !== "available";
        const status = {held: "RESERVED", sold: "SOLD"}[item.state] || "UNAVAILABLE";

        const price = Number(item.price || 0);

        article.innerHTML = `

            <img
                class="shop-image"
                src="${item.image}"
                alt="${item.name || ""}">

            <h2 class="shop-title">
                ${item.name || ""}
            </h2>

            <div class="shop-stats">
                ${item.stats || ""}
            </div>

            <p class="shop-description">
                ${item.desc || ""}
            </p>

            <button
                class="acquire-button"
                type="button">

                ${
                    unavailable
                        ? status
                        : `$${price.toLocaleString("en-US")}`
                }

            </button>

        `;

        const button = article.querySelector(".acquire-button");
        const image = article.querySelector(".shop-image");


        /* ============================= */
        /* SOLD OUT */
        /* ============================= */

        if (unavailable || !price) {

            button.disabled = true;

            button.style.opacity = ".45";
            button.style.cursor = "not-allowed";

            if (item.state === "sold" || !price) image.style.filter = "grayscale(1)";

        }


        /* ============================= */
        /* AVAILABLE */
        /* ============================= */

        else {

            button.onclick = () => {

                buyRelic(item.id, button);

            };

        }


        /* ============================= */
        /* IMAGE CLICK */
        /* ============================= */

        image.onclick = () => {

            const images = [
                item.image,
                ...(Array.isArray(item.gallery) ? item.gallery : [])
            ];

            openGallery(images);

        };

        shop.appendChild(article);

    });

}


/* ============================= */
/* HEADER HIDE ON SCROLL */
/* ============================= */

const header = document.querySelector(".archive-header");

window.addEventListener("scroll", () => {

    if (!header) return;

    if (window.scrollY > 80) {

        header.classList.add("hidden");

    } else {

        header.classList.remove("hidden");

    }

});

