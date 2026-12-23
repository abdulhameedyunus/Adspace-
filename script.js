
const form = document.getElementById("adForm");
const mediaInput = document.getElementById("media");
const preview = document.getElementById("preview");
const container = document.getElementById("ads-container");
const search = document.getElementById("search");

let selectedCategory = "All";
let previewURL = null;

// Create a local database
const request = indexedDB.open("AdSpaceDB", 1);

request.onupgradeneeded = function(event) {
    const db = event.target.result;

    db.createObjectStore("ads", {
        keyPath: "id",
        autoIncrement: true
    });
};

request.onsuccess = function(event) {
    loadAds();
};

// Database helper
function getDB() {
    return new Promise((resolve, reject) => {
        if (!request.result) {
            reject("Database unavailable");
            return;
        }
        resolve(request.result);
    });
}

// Preview uploaded media
mediaInput.addEventListener("change", function() {
    preview.replaceChildren();

    const file = this.files[0];

    if (!file) return;

    if (previewURL) URL.revokeObjectURL(previewURL);

    previewURL = URL.createObjectURL(file);

    let element;

    if (file.type.startsWith("image/")) {
        element = document.createElement("img");
    } else if (file.type.startsWith("video/")) {
        element = document.createElement("video");
        element.controls = true;
    } else {
        alert("Please select an image or video.");
        this.value = "";
        return;
    }

    element.src = previewURL;
    preview.appendChild(element);
});

// Publish advertisement
form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const file = mediaInput.files[0];

    if (!file) {
        alert("Please upload an image or video.");
        return;
    }

    const ad = {
        business: document.getElementById("business").value.trim(),
        title: document.getElementById("title").value.trim(),
        category: document.getElementById("category").value,
        description: document.getElementById("description").value.trim(),
        whatsapp: document.getElementById("whatsapp").value.replace(/\D/g, ""),
        media: file,
        mediaType: file.type,
        date: new Date().toISOString()
    };

    if (!ad.business || !ad.title || !ad.description ||
        !ad.category || !ad.whatsapp) {
        alert("Please complete all fields.");
        return;
    }

    if (ad.whatsapp.length < 10) {
        alert("Please enter a valid WhatsApp number.");
        return;
    }

    try {
        const db = await getDB();
        const transaction = db.transaction("ads", "readwrite");

        transaction.objectStore("ads").add(ad);

        transaction.oncomplete = function() {
            alert("Your advertisement has been published!");
            form.reset();
            preview.replaceChildren();

            if (previewURL) URL.revokeObjectURL(previewURL);
            previewURL = null;

            loadAds();
        };

        transaction.onerror = function() {
            alert("Could not save advertisement.");
        };

    } catch(error) {
        alert("Database error. Please try again.");
    }
});

// Load advertisements
async function loadAds() {
    try {
        const db = await getDB();

        const transaction = db.transaction("ads", "readonly");
        const store = transaction.objectStore("ads");
        const result = store.getAll();

        result.onsuccess = function() {
            displayAds(result.result);
        };

    } catch(error) {
        container.textContent = "Unable to load advertisements.";
    }
}

// Display advertisements
function displayAds(ads) {
    container.replaceChildren();

    const filtered = ads.filter(ad => {
        const matchesCategory =
            selectedCategory === "All" ||
            ad.category === selectedCategory;

        const query = search.value.toLowerCase();

        const matchesSearch =
            ad.title.toLowerCase().includes(query) ||
            ad.business.toLowerCase().includes(query) ||
            ad.description.toLowerCase().includes(query);

        return matchesCategory && matchesSearch;
    });

    if (filtered.length === 0) {
        const message = document.createElement("p");
        message.className = "empty";
        message.textContent = "No advertisements found.";
        container.appendChild(message);
        return;
    }

    filtered.reverse().forEach(ad => {
        const card = document.createElement("article");
        card.className = "ad-card";

        const mediaURL = URL.createObjectURL(ad.media);
        let mediaElement;

        if (ad.mediaType.startsWith("video/")) {
            mediaElement = document.createElement("video");
            mediaElement.controls = true;
        } else {
            mediaElement = document.createElement("img");
            mediaElement.alt = ad.title;
        }

        mediaElement.src = mediaURL;

        const info = document.createElement("div");
        info.className = "ad-info";

        const category = document.createElement("span");
        category.className = "ad-category";
        category.textContent = ad.category;

        const title = document.createElement("h3");
        title.textContent = ad.title;

        const business = document.createElement("p");
        business.textContent = ad.business;

        const description = document.createElement("p");
        description.textContent = ad.description;

        const contact = document.createElement("a");
        contact.className = "whatsapp-btn";
        contact.textContent = "Contact on WhatsApp";
        contact.href =
            "https://wa.me/" + encodeURIComponent(ad.whatsapp);
        contact.target = "_blank";
        contact.rel = "noopener noreferrer";

        info.append(category, title, business, description, contact);
        card.append(mediaElement, info);
        container.appendChild(card);
    });
}

// Search advertisements
search.addEventListener("input", loadAds);

// Category filtering
document.querySelectorAll(".category-list button").forEach(button => {
    button.addEventListener("click", function() {
        selectedCategory = this.dataset.category;

        document.querySelectorAll(".category-list button")
            .forEach(btn => btn.classList.remove("active"));

        this.classList.add("active");
        loadAds();
    });
});

// Default active category
document.querySelector('[data-category="All"]').classList.add("active");

const currencyPrices = {
    NGN: {
        symbol: "₦",
        basic: "2,000",
        featured: "5,000",
        premium: "10,000"
    },
    USD: {
        symbol: "$",
        basic: "2",
        featured: "5",
        premium: "10"
    },
    EUR: {
        symbol: "€",
        basic: "2",
        featured: "5",
        premium: "10"
    },
    GBP: {
        symbol: "£",
        basic: "2",
        featured: "5",
        premium: "10"
    },
    KES: {
        symbol: "KSh ",
        basic: "250",
        featured: "650",
        premium: "1,300"
    }
};

const currencySelector = document.getElementById("currency");

currencySelector.addEventListener("change", function() {
    const selected = currencyPrices[this.value];

    document.querySelectorAll("[data-price]").forEach(price => {
        const plan = price.dataset.price;

        price.textContent =
            selected.symbol + selected[plan];
    });
});

document.querySelectorAll(".plan-btn").forEach(button => {
    button.addEventListener("click", function() {
        const plan = this.dataset.plan;

        alert(
            "You selected the " + plan +
            " package. Payment processing will be available soon."
        );
    });
});
