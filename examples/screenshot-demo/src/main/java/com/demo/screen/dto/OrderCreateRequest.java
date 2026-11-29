package com.demo.screen.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

public class OrderCreateRequest {
    /** 客户编号 */
    @Schema(description = "客户编号", required = true)
    private String customerId;

    /** 商品明细 */
    @Schema(description = "商品明细", required = true)
    private List<OrderItem> items;

    /** 备注 */
    @Schema(description = "订单备注")
    private String remark;

    public String getCustomerId() {
        return customerId;
    }

    public void setCustomerId(String customerId) {
        this.customerId = customerId;
    }

    public List<OrderItem> getItems() {
        return items;
    }

    public void setItems(List<OrderItem> items) {
        this.items = items;
    }

    public String getRemark() {
        return remark;
    }

    public void setRemark(String remark) {
        this.remark = remark;
    }
}

class OrderItem {
    /** 商品编号 */
    private String skuId;

    /** 购买数量 */
    private Integer quantity;

    public String getSkuId() {
        return skuId;
    }

    public void setSkuId(String skuId) {
        this.skuId = skuId;
    }

    public Integer getQuantity() {
        return quantity;
    }

    public void setQuantity(Integer quantity) {
        this.quantity = quantity;
    }
}
