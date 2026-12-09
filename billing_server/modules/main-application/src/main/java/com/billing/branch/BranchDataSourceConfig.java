package com.billing.branch;

import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;

@Component
public class BranchDataSourceConfig implements BeanPostProcessor, Ordered {

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }

    @Override
    public Object postProcessAfterInitialization(Object bean, String beanName) {
        if (bean instanceof JdbcTemplate template) {
            DataSource ds = template.getDataSource();
            if (ds != null && !(ds instanceof BranchDataSource)) {
                template.setDataSource(new BranchDataSource(ds));
            }
            return bean;
        }
        if (bean instanceof DataSource source && !(bean instanceof BranchDataSource)) {
            return new BranchDataSource(source);
        }
        return bean;
    }
}
