package com.payana.routing;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.ComponentScan;

@SpringBootApplication
@ComponentScan({"com.payana.routing", "com.payana.api", "com.payana.config", "com.payana.service"})
public class PayanaRoutingApplication {
    public static void main(String[] args) {
        SpringApplication.run(PayanaRoutingApplication.class, args);
    }
}
