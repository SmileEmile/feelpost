package com.demo.screen.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 告警监控接口
 */
@RestController
@RequestMapping("/api/alarms")
public class AlarmController {

    private static Map<String, Object> ok(Object data) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("message", "ok");
        response.put("data", data);
        return response;
    }

    /**
     * 查询最近告警
     */
    @GetMapping("/recent")
    @Operation(summary = "查询最近告警", description = "返回最近 24 小时的告警，按发生时间倒序。")
    public Map<String, Object> recent(@RequestParam(defaultValue = "24") @Parameter(description = "小时数") Integer hours) {
        List<Map<String, Object>> alarms = List.of(
                Map.of("alarmId", "ALM-20261126-001", "level", "P1", "title", "订单回调超时", "module", "order", "occurredAt", "2026-11-26 09:51:20", "status", "OPEN"),
                Map.of("alarmId", "ALM-20261126-002", "level", "P2", "title", "用户同步延迟", "module", "user", "occurredAt", "2026-11-26 08:12:44", "status", "ACK")
        );
        return ok(Map.of("hours", hours, "total", alarms.size(), "list", alarms));
    }

    /**
     * 确认告警
     */
    @PostMapping("/{alarmId}/ack")
    @Operation(summary = "确认告警", description = "记录确认人和确认备注，重复确认幂等。")
    public Map<String, Object> ack(@PathVariable String alarmId, @RequestParam String operator,
                                   @RequestParam(required = false) String note) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("alarmId", alarmId);
        data.put("operator", operator);
        data.put("note", note == null ? "" : note);
        data.put("acknowledged", true);
        return ok(data);
    }

    /**
     * 等待 3 秒
     */
    @GetMapping("/wait")
    @Operation(summary = "等待 3 秒", description = "接口等待 3 秒后返回。")
    public Map<String, Object> waitForThreeSeconds() throws InterruptedException {
        Thread.sleep(3000);
        return ok(Map.of("waited", "3s"));
    }

    /**
     * 告警汇总
     */
    @GetMapping("/summary")
    @Operation(summary = "告警汇总", description = "按级别和业务模块统计当前未恢复告警。")
    public Map<String, Object> summary() {
        return ok(Map.of(
                "total", 2,
                "byLevel", Map.of("P1", 1, "P2", 1),
                "byModule", Map.of("order", 1, "user", 1)
        ));
    }


}