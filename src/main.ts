import "./styles/app.css";
import { mountApp } from "./app";

mountApp(document.getElementById("app")!);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => registration.unregister());
  });
}
