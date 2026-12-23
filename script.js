
import { initializeApp } from
"https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
    getAuth,
    signInAnonymously
} from
"https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    onSnapshot,
    query,
    orderBy,
    serverTimestamp
} from
"https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// CLOUDINARY CONFIGURATION
const CLOUD_NAME = "soadqsyd";
const UPLOAD_PRESET = "adspace_upload";

// FIREBASE CONFIGURATION
const firebaseConfig = {
    apiKey: "AIzaSyBvV_nQqdLQY2_MnxTbGybpN_oXOMmd6MQ",
    authDomain: "adspace-90145.firebaseapp.com",
    projectId: "adspace-90145",
    storageBucket: "adspace-90145.firebasestorage.app",
    messagingSenderId: "196371113088",
    appId: "1:196371113088:web:fa91adc39bc780e5b87265",
    measurementId: "G-2GP9YQ45ZP"
};

// INITIALIZE FIREBASE
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// WEBSITE ELEMENTS
const form = document.getElementById("adForm");
const mediaInput = document.getElementById("media");
const preview = document.getElementById("preview");
const container = document.getElementById("ads-container");
const search = document.getElementById("search");

let selectedCategory = "All";
let allAds = [];
let previewURL = null;
let currentUser = null;

// AUTHENTICATION
signInAnonymously(auth)
.then(result => {
    currentUser = result.user;
    console.log("AdSpace connected to Firebase!");
    startAdsListener();
})
.catch(error => {
    console.error("Authentication error:", error);
    container.textContent =
        "Could not connect. Please refresh the website.";
});

// IMAGE AND VIDEO PREVIEW
mediaInput.addEventListener("change", function() {
    preview.replaceChildren();

    const file = this.files[0];
    if (!file) return;

    if (previewURL) {
        URL.revokeObjectURL(previewURL);
    }

    previewURL = URL.createObjectURL(file);

    const element = document.createElement(
        file.type.startsWith("video/") ? "video" : "img"
    );

    element.src = previewURL;

    if (element.tagName === "VIDEO") {
        element.controls = true;
    }

    preview.appendChild(element);
});

// UPLOAD TO CLOUDINARY
async function uploadToCloudinary(file) {

    const resourceType = file.type.startsWith("video/")
        ? "video"
        : "image";

    const uploadURL =
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`;

    const formData = new FormData();

    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);

    const response = await fetch(uploadURL, {
        method: "POST",
        body: formData
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.error?.message || "Cloudinary upload failed."
        );
    }

    return result.secure_url;
}

// PUBLISH ADVERTISEMENT
form.addEventListener("submit", async function(event) {

    event.preventDefault();

    if (!currentUser) {
        alert("Please wait for AdSpace to connect.");
        return;
    }

    const file = mediaInput.files[0];

    if (!file) {
        alert("Please select an image or video.");
        return;
    }

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "video/mp4",
        "video/webm"
    ];

    if (!allowedTypes.includes(file.type)) {
        alert("Choose JPG, PNG, WebP, MP4 or WebM.");
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        alert("File must be smaller than 10MB.");
        return;
    }

    const button = form.querySelector(
        'button[type="submit"]'
    );

    button.disabled = true;
    button.textContent = "Uploading...";

    try {

        const business =
            document.getElementById("business").value.trim();

        const title =
            document.getElementById("title").value.trim();

        const category =
            document.getElementById("category").value;

        const description =
            document.getElementById("description").value.trim();

        const whatsapp =
            document.getElementById("whatsapp").value.replace(/\D/g, "");

        if (
            !business ||
            !title ||
            !category ||
            !description ||
            whatsapp.length < 10
        ) {
            throw new Error(
                "Please complete all fields correctly."
            );
        }

        // UPLOAD MEDIA TO CLOUDINARY
        const mediaURL = await uploadToCloudinary(file);

        // SAVE ADVERTISEMENT TO FIRESTORE
        await addDoc(collection(db, "advertisements"), {

            business,
            title,
            category,
            description,
            whatsapp,

            mediaURL,

            mediaType: file.type.startsWith("video/")
                ? "video"
                : "image",

            owner: currentUser.uid,
            createdAt: serverTimestamp()

        });

        alert("Advertisement successfully published!");

        form.reset();
        preview.replaceChildren();

        if (previewURL) {
            URL.revokeObjectURL(previewURL);
            previewURL = null;
        }

    } catch(error) {

        console.error(error);
        alert("Upload failed: " + error.message);

    } finally {

        button.disabled = false;
        button.textContent = "Publish Advertisement";

    }

});

// LISTEN FOR ADVERTISEMENTS FROM ALL DEVICES
function startAdsListener() {

    const adsQuery = query(
        collection(db, "advertisements"),
        orderBy("createdAt", "desc")
    );

    onSnapshot(adsQuery, snapshot => {

        allAds = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        displayAds();

    }, error => {

        console.error(error);
        container.textContent =
            "Unable to load advertisements.";

    });

}

// DISPLAY ADVERTISEMENTS
function displayAds() {

    container.replaceChildren();

    const keyword = search.value.toLowerCase();

    const filtered = allAds.filter(ad => {

        const matchesCategory =
            selectedCategory === "All" ||
            ad.category === selectedCategory;

        const matchesSearch =
            (ad.title || "").toLowerCase().includes(keyword) ||
            (ad.business || "").toLowerCase().includes(keyword) ||
            (ad.description || "").toLowerCase().includes(keyword);

        return matchesCategory && matchesSearch;

    });

    if (!filtered.length) {

        const message = document.createElement("p");
        message.className = "empty";
        message.textContent = "No advertisements found.";

        container.appendChild(message);
        return;

    }

    filtered.forEach(ad => {

        const card = document.createElement("article");
        card.className = "ad-card";

        const media = document.createElement(
            ad.mediaType === "video" ? "video" : "img"
        );

        media.src = ad.mediaURL;

        if (ad.mediaType === "video") {
            media.controls = true;
            media.preload = "metadata";
        } else {
            media.alt = ad.title;
        }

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

        info.append(
            category,
            title,
            business,
            description,
            contact
        );

        card.append(media, info);
        container.appendChild(card);

    });

}

// SEARCH
search.addEventListener("input", displayAds);

// CATEGORY FILTERING
document.querySelectorAll(".category-list button")
.forEach(button => {

    button.addEventListener("click", function() {

        selectedCategory = this.dataset.category;

        document.querySelectorAll(".category-list button")
        .forEach(btn => btn.classList.remove("active"));

        this.classList.add("active");

        displayAds();

    });

});

const allCategoryButton =
    document.querySelector('[data-category="All"]');

if (allCategoryButton) {
    allCategoryButton.classList.add("active");
}
