
package com.teqzo.web;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.teqzo.config.AppConfig;
import com.teqzo.config.AppContext;
import com.teqzo.repository.Database;
import com.teqzo.filter.DeviceFilter;
import com.teqzo.filter.SortOption;
import com.teqzo.dto.PageResponse;
import com.teqzo.dto.DeviceSummary;
import com.teqzo.repository.DataAccessException;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class TeqzoApiServer {

    private static AppContext context;

    public static void main(String[] args) throws IOException {
        AppConfig config = AppConfig.load();
        Database database = new Database(
            config.jdbcUrl(), config.dbUser(), config.dbPassword()
        );

        try {
            database.connection();
            context = new AppContext(config, database);
        } catch (RuntimeException e) {
            System.err.println("Database connection failed: " + e.getMessage());
            database.close();
            return;
        }

        int port = Integer.parseInt(
            System.getenv().getOrDefault("PORT", "8080")
        );

        HttpServer server = HttpServer.create(
            new InetSocketAddress("0.0.0.0", port), 0
        );

        server.createContext("/api/health", exchange -> {
            if (!"GET".equals(exchange.getRequestMethod())) {
                send(exchange, 405, "{\"error\":\"Method not allowed\"}");
                return;
            }
            send(exchange, 200,
                "{\"status\":\"ok\",\"service\":\"TEQZO API\"}");
        });

        server.createContext("/api/devices", exchange -> {
            try {
                if (!"GET".equals(exchange.getRequestMethod())) {
                    send(exchange, 405,
                        "{\"error\":\"Method not allowed\"}");
                    return;
                }

                Map<String, String> params =
                    parseQuery(exchange.getRequestURI().getRawQuery());

                DeviceFilter filter = new DeviceFilter();
                filter.q = params.get("q");
                filter.page = parseInt(params.get("page"), 0);
                filter.size = Math.max(1,
                    Math.min(100, parseInt(params.get("size"), 20)));
                filter.sort = SortOption.fromKey(params.get("sort"));

                PageResponse<DeviceSummary> result =
                    context.deviceService.search(filter);

                StringBuilder json = new StringBuilder();
                json.append("{\"page\":").append(result.page())
                    .append(",\"size\":").append(result.size())
                    .append(",\"totalItems\":").append(result.totalItems())
                    .append(",\"totalPages\":").append(result.totalPages())
                    .append(",\"hasNext\":").append(result.hasNext())
                    .append(",\"items\":[");

                for (int i = 0; i < result.items().size(); i++) {
                    if (i > 0) json.append(",");
                    DeviceSummary d = result.items().get(i);
                    json.append("{")
                        .append("\"id\":").append(quote(d.id())).append(",")
                        .append("\"name\":").append(quote(d.name())).append(",")
                        .append("\"brandId\":").append(quote(d.brandId())).append(",")
                        .append("\"brandName\":").append(quote(d.brandName())).append(",")
                        .append("\"thumbnailUrl\":").append(quote(d.thumbnailUrl())).append(",")
                        .append("\"sourceUrl\":").append(quote(d.sourceUrl())).append(",")
                        .append("\"releaseYear\":")
                        .append(d.releaseYear() == null ? "null" : d.releaseYear()).append(",")
                        .append("\"status\":").append(quote(d.status())).append(",")
                        .append("\"specificationsAvailable\":")
                        .append(d.specificationsAvailable())
                        .append("}");
                }

                json.append("]}");
                send(exchange, 200, json.toString());

            } catch (IllegalArgumentException e) {
                send(exchange, 400, "{\"error\":\"Invalid query parameters\"}");
            } catch (Exception e) {
                e.printStackTrace();
                send(exchange, 500, "{\"error\":\"Request failed\"}");
            }
        });

        server.setExecutor(java.util.concurrent.Executors.newFixedThreadPool(8));
        server.start();

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            server.stop(1);
            database.close();
        }));

        System.out.println("TEQZO API running on port " + port);
    }

    private static int parseInt(String value, int fallback) {
        if (value == null || value.isBlank()) return fallback;
        try {
            return Integer.parseInt(value);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Invalid number");
        }
    }

    private static Map<String, String> parseQuery(String raw) {
        Map<String, String> result = new HashMap<>();
        if (raw == null || raw.isBlank()) return result;

        for (String pair : raw.split("&")) {
            String[] parts = pair.split("=", 2);
            String key = decode(parts[0]);
            String value = parts.length > 1 ? decode(parts[1]) : "";
            result.put(key, value);
        }
        return result;
    }

    private static String decode(String value) {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }

    private static String quote(String value) {
        if (value == null) return "null";
        StringBuilder out = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (c < 32) {
                        out.append(String.format("\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        return out.append("\"").toString();
    }

    private static void send(
        HttpExchange exchange, int status, String body
    ) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set(
            "Content-Type", "application/json; charset=UTF-8"
        );
        exchange.getResponseHeaders().set(
            "Access-Control-Allow-Origin", "*"
        );
        exchange.sendResponseHeaders(status, bytes.length);
        try (var output = exchange.getResponseBody()) {
            output.write(bytes);
        }
    }
}
