let l; try { l = localStorage.getItem("lang"); } catch (e) {}
if (l !== "en" && l !== "ar") l = (navigator.language || "").toLowerCase().startsWith("ar") ? "ar" : "en";
location.replace(l + "/index.html");
