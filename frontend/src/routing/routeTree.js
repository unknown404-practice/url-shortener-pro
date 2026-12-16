import { createElement } from "react";
import { createRootRoute, createRoute, createRouter, Link, Outlet } from "@tanstack/react-router";
import SnapedgeApp from "../components/SnapedgeApp";
import AnalyticsPage from "../pages/AnalyticsPage";
import AuthPage from "../pages/AuthPage";
import { checkAuth, redirectIfAuthenticated, syncAuth } from "../utils/authHelper";

function NotFoundView() {
  return createElement(
    "main",
    { className: "se-container cyber-p-lg cyber-pt-xl cyber-pb-xl" },
    createElement(
      "div",
      { className: "cyber-neon-border", style: { maxWidth: "36rem", marginInline: "auto" } },
      createElement(
        "div",
        { className: "cyber-card cyber-card--glow cyber-text-center" },
        createElement(
          "div",
          { className: "cyber-card__header" },
          createElement("span", { className: "cyber-card__title" }, "EDGE NOT FOUND"),
          createElement("span", { className: "cyber-badge cyber-badge--magenta cyber-badge--sm" }, "404")
        ),
        createElement(
          "div",
          { className: "cyber-card__body cyber-flex cyber-flex-col cyber-items-center cyber-gap-md" },
          createElement(
            "p",
            { className: "cyber-text-secondary", style: { margin: 0 } },
            "No route is registered at this address."
          ),
          createElement(
            Link,
            { to: "/", className: "cyber-btn cyber-btn--filled" },
            "RETURN TO SNAP//EDGE"
          )
        )
      )
    )
  );
}

const rootRoute = createRootRoute({
  component: () => createElement(Outlet),
  notFoundComponent: NotFoundView,
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: syncAuth,
  component: SnapedgeApp,
});

const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/auth",
  beforeLoad: redirectIfAuthenticated,
  component: AuthPage,
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  beforeLoad: checkAuth,
  component: SnapedgeApp,
});

const analyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/analytics/$urlId",
  beforeLoad: checkAuth,
  component: AnalyticsPage,
});

export const routeTree = rootRoute.addChildren([
  homeRoute,
  authRoute,
  dashboardRoute,
  analyticsRoute,
]);

export function createAppRouter(queryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
  });
}
