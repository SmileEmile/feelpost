package com.demo.screen.controller;

import com.demo.screen.dto.UserCreateRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 用户管理接口
 */
@RestController
@RequestMapping("/api/users")
public class UserController {

    private static final List<Map<String, Object>> USERS = List.of(
            user(1001L, "林晓", "138****2048", "华东运营中心", true, "2026-11-26 10:24:18"),
            user(1002L, "周宁", "139****5120", "华南运营中心", true, "2026-11-25 16:08:42")
    );

    private static Map<String, Object> user(Long id, String name, String phone, String department,
                                             Boolean enabled, String createdAt) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", id);
        item.put("name", name);
        item.put("phone", phone);
        item.put("department", department);
        item.put("enabled", enabled);
        item.put("createdAt", createdAt);
        return item;
    }

    private static Map<String, Object> ok(Object data) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("message", "ok");
        response.put("data", data);
        return response;
    }

    /**
     * 分页查询用户列表
     */
    @GetMapping
    @Operation(summary = "分页查询用户", description = "支持姓名关键字和部门筛选，按创建时间倒序。")
    public Map<String, Object> list(
            @RequestParam(required = false) @Parameter(description = "姓名关键字") String keyword,
            @RequestParam(required = false) @Parameter(description = "部门编码") String department,
            @RequestParam(defaultValue = "1") @Parameter(description = "页码") Integer page,
            @RequestParam(defaultValue = "20") @Parameter(description = "每页条数") Integer size) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("total", USERS.size());
        data.put("page", page);
        data.put("size", size);
        data.put("list", USERS);
        data.put("filters", Map.of(
                "keyword", keyword == null ? "" : keyword,
                "department", department == null ? "" : department
        ));
        return ok(data);
    }

    /**
     * 查询用户详情
     */
    @GetMapping("/{id}")
    @Operation(summary = "查询用户详情", description = "根据用户 ID 查询基础信息、所属部门和状态。")
    public Map<String, Object> detail(@PathVariable @Parameter(description = "用户 ID") Long id) {
        return ok(user(id, "林晓", "138****2048", "华东运营中心", true, "2026-11-26 10:24:18"));
    }

    /**
     * 创建用户
     */
    @PostMapping
    @Operation(summary = "创建用户", description = "姓名与手机号必填，创建后默认启用。")
    public Map<String, Object> create(@RequestBody UserCreateRequest request) {
        Map<String, Object> data = user(1003L,
                request.getName(),
                request.getPhone(),
                request.getDepartment(),
                request.getEnabled() == null || request.getEnabled(),
                "2026-11-27 10:00:00");
        return ok(data);
    }

    /**
     * 更新用户
     */
    @PutMapping("/{id}")
    @Operation(summary = "更新用户", description = "按用户 ID 更新姓名、部门和启用状态。")
    public Map<String, Object> update(@PathVariable Long id, @RequestBody UserCreateRequest request) {
        return ok(user(id,
                request.getName(),
                request.getPhone(),
                request.getDepartment(),
                request.getEnabled() == null || request.getEnabled(),
                "2026-11-26 10:24:18"));
    }

    /**
     * 删除用户
     */
    @DeleteMapping("/{id}")
    @Operation(summary = "删除用户", description = "逻辑删除用户，不影响历史订单。")
    public Map<String, Object> delete(@PathVariable Long id) {
        return ok(Map.of("id", id, "deleted", true));
    }
}
