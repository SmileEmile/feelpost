package com.demo.screen.controller;

import com.demo.screen.dto.OrderCreateRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 订单中心接口
 */
@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private static Map<String, Object> order(String orderNo, String customerId, String status, double amount, String createdAt) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("orderNo", orderNo);
        item.put("customerId", customerId);
        item.put("status", status);
        item.put("amount", amount);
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
     * 查询订单列表
     */
    @GetMapping
    @Operation(summary = "查询订单列表", description = "支持状态、客户编号与时间范围筛选。")
    public Map<String, Object> list(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String customerId,
            @RequestParam(required = false) String beginDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(defaultValue = "1") Integer page,
            @RequestParam(defaultValue = "20") Integer size) {
        List<Map<String, Object>> orders = List.of(
                order("SO202611260001", "C-2088", "PAID", 399.00, "2026-11-26 09:30:12"),
                order("SO202611260002", "C-2091", "SHIPPED", 1299.00, "2026-11-26 09:42:03")
        );
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("total", orders.size());
        data.put("page", page);
        data.put("size", size);
        data.put("list", orders);
        data.put("filters", Map.of(
                "status", status == null ? "" : status,
                "customerId", customerId == null ? "" : customerId,
                "beginDate", beginDate == null ? "" : beginDate,
                "endDate", endDate == null ? "" : endDate
        ));
        return ok(data);
    }

    /**
     * 创建订单
     */
    @PostMapping
    @Operation(summary = "创建订单", description = "创建订单并返回订单号，库存不足时返回业务错误。")
    public Map<String, Object> create(@RequestBody OrderCreateRequest request) {
        Map<String, Object> data = order("SO202611270001",
                request.getCustomerId(), "CREATED", 599.00, "2026-11-27 10:00:00");
        data.put("items", request.getItems());
        data.put("remark", request.getRemark());
        return ok(data);
    }

    /**
     * 查询订单详情
     */
    @GetMapping("/{orderNo}")
    @Operation(summary = "查询订单详情", description = "根据订单号查询商品明细、支付状态和物流状态。")
    public Map<String, Object> detail(@PathVariable @Parameter(description = "订单号") String orderNo) {
        Map<String, Object> data = order(orderNo, "C-2088", "PAID", 399.00, "2026-11-26 09:30:12");
        data.put("items", List.of(
                Map.of("skuId", "SKU-001", "name", "桌面开发支架", "quantity", 1, "price", 399.00)
        ));
        data.put("logistics", Map.of("company", "顺丰", "trackingNo", "SF1234567890", "status", "IN_TRANSIT"));
        return ok(data);
    }

    /**
     * 更新订单状态
     */
    @PatchMapping("/{orderNo}/status")
    @Operation(summary = "更新订单状态", description = "仅允许在待支付、已支付、已发货之间流转。")
    public Map<String, Object> updateStatus(@PathVariable String orderNo, @RequestParam String status) {
        Map<String, Object> data = order(orderNo, "C-2088", status, 399.00, "2026-11-26 09:30:12");
        data.put("updated", true);
        return ok(data);
    }
}
