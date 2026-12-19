package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.config.AppProperties;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/v1/locations")
@Tag(name = "Locations", description = "Country, State, City, and Pincode lookup proxy.")
public class LocationController {

    private final AppProperties appProperties;
    private final RestClient cscClient;
    private final RestClient postalClient;
    private final Map<String, List<Map<String, Object>>> listCache = new ConcurrentHashMap<>();
    private final Map<String, Map<String, String>> pincodeCache = new ConcurrentHashMap<>();

    public LocationController(AppProperties appProperties) {
        this.appProperties = appProperties;
        this.cscClient = RestClient.builder()
                .baseUrl("https://api.countrystatecity.in/v1")
                .build();
        this.postalClient = RestClient.builder()
                .baseUrl("https://nominatim.openstreetmap.org")
                .defaultHeader("User-Agent", "BazaarlyCommerce/1.0")
                .build();
    }

    @GetMapping("/countries")
    @Operation(summary = "List all countries with ISO2, phonecode, and emoji")
    public ResponseEntity<List<Map<String, Object>>> getCountries() {
        List<Map<String, Object>> countries = listCache.computeIfAbsent("countries", k -> {
            List<Map<String, Object>> res = cscClient.get()
                    .uri("/countries")
                    .header("X-CSCAPI-KEY", appProperties.countryStateCityApiKey())
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return res != null ? res : Collections.emptyList();
        });
        return ResponseEntity.ok(countries);
    }

    @GetMapping("/countries/{countryIso}/states")
    @Operation(summary = "List all states/provinces for a country")
    public ResponseEntity<List<Map<String, Object>>> getStates(@PathVariable String countryIso) {
        String iso = countryIso.toUpperCase();
        List<Map<String, Object>> states = listCache.computeIfAbsent("states:" + iso, k -> {
            List<Map<String, Object>> res = cscClient.get()
                    .uri("/countries/{countryIso}/states", iso)
                    .header("X-CSCAPI-KEY", appProperties.countryStateCityApiKey())
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return res != null ? res : Collections.emptyList();
        });
        return ResponseEntity.ok(states);
    }

    @GetMapping("/countries/{countryIso}/states/{stateIso}/cities")
    @Operation(summary = "List all cities for a state")
    public ResponseEntity<List<Map<String, Object>>> getCities(
            @PathVariable String countryIso,
            @PathVariable String stateIso
    ) {
        String cIso = countryIso.toUpperCase();
        String sIso = stateIso.toUpperCase();
        List<Map<String, Object>> cities = listCache.computeIfAbsent("cities:" + cIso + ":" + sIso, k -> {
            List<Map<String, Object>> res = cscClient.get()
                    .uri("/countries/{countryIso}/states/{stateIso}/cities", cIso, sIso)
                    .header("X-CSCAPI-KEY", appProperties.countryStateCityApiKey())
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return res != null ? res : Collections.emptyList();
        });
        return ResponseEntity.ok(cities);
    }

    @GetMapping("/pincode/{pincode}")
    @Operation(summary = "Lookup Indian pincode for city/district and state")
    @SuppressWarnings("unchecked")
    public ResponseEntity<Map<String, String>> lookupPincode(@PathVariable String pincode) {
        if (!pincode.matches("^\\d{6}$")) {
            return ResponseEntity.badRequest().body(Map.of());
        }
        Map<String, String> cached = pincodeCache.get(pincode);
        if (cached != null) {
            return ResponseEntity.ok(cached);
        }
        try {
            List<Map<String, Object>> response = postalClient.get()
                    .uri("/search?postalcode={pincode}&countrycodes=in&format=json&addressdetails=1&limit=1", pincode)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            if (response == null || response.isEmpty()) {
                return ResponseEntity.ok(Map.of());
            }
            Map<String, Object> address = (Map<String, Object>) response.getFirst().get("address");
            if (address == null || address.isEmpty()) {
                return ResponseEntity.ok(Map.of());
            }
            Object rawCity = address.get("city");
            if (rawCity == null) rawCity = address.get("town");
            if (rawCity == null) rawCity = address.get("state_district");
            if (rawCity == null) rawCity = address.get("county");
            String city = rawCity != null ? String.valueOf(rawCity) : "";
            String state = String.valueOf(address.getOrDefault("state", ""));
            Map<String, String> result = Map.of("city", city, "state", state);
            if (!city.isEmpty() || !state.isEmpty()) {
                pincodeCache.put(pincode, result);
            }
            return ResponseEntity.ok(result);
        } catch (Exception ex) {
            return ResponseEntity.ok(Map.of());
        }
    }
}
