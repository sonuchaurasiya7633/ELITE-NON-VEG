async function mountStorefront() {
  if (location.protocol === "file:") return;
  const response = await fetch("/index.html");
  if (!response.ok) throw new Error("Storefront layout could not load");
  const template = new DOMParser().parseFromString(await response.text(), "text/html");
  const header = template.getElementById("mainHeader");
  const footer = template.getElementById("contact");
  if (!header || !footer) throw new Error("Storefront layout is incomplete");

  header.classList.add("is-scrolled");
  const searchInput = header.querySelector("#headerProductSearch");
  const categorySelect = header.querySelector("#headerSearchCategory");
  searchInput.removeAttribute("oninput");
  categorySelect.removeAttribute("onchange");
  searchInput.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const params = new URLSearchParams({category: categorySelect.value});
    const query = searchInput.value.trim();
    if (query) params.set("q", query);
    location.href = "/?" + params;
  });
  searchInput.title = "Press Enter to search";
  header.querySelectorAll(".nav-dropdown-menu a").forEach(link => link.removeAttribute("onclick"));

  document.getElementById("sharedHeader").replaceWith(header);
  const footerPlaceholder = document.getElementById("sharedFooter");
  const footerContent = document.createDocumentFragment();
  for (let section = footer; section && section.tagName !== "SCRIPT"; section = section.nextElementSibling) {
    footerContent.append(document.importNode(section, true));
  }
  footerPlaceholder.replaceWith(footerContent);

  for (const source of ["/delivery-pincodes.js", "/app.js"]) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = source;
      script.onload = resolve;
      script.onerror = reject;
      document.body.append(script);
    });
  }
}

mountStorefront().catch(error => console.error(error));
