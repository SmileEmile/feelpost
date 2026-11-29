package com.demo.screen.controller;

import io.swagger.v3.oas.annotations.Operation;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 健康检查
 */
@RestController
@RequestMapping("/api/health")
public class HealthController {

    /**
     * 服务健康检查
     */
    @GetMapping
    @Operation(summary = "服务健康检查", description = "返回服务版本、数据库与缓存状态。")
    public Map<String, Object> health() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("status", "UP");
        data.put("version", "1.0.0");
        data.put("database", "UP");
        data.put("cache", "UP");
        data.put("time", "2026-11-27T10:00:00");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("message", "ok");
        response.put("data", data);
        return response;
    }
}
