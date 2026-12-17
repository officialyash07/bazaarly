package com.bazaarly.bazaarlybackend.config;

import org.hibernate.boot.model.FunctionContributions;
import org.hibernate.boot.model.FunctionContributor;
import org.hibernate.type.BasicType;
import org.hibernate.type.StandardBasicTypes;

public class PostgresFunctionContributor implements FunctionContributor {

    @Override
    public void contributeFunctions(FunctionContributions functionContributions) {
        BasicType<Boolean> booleanType = functionContributions.getTypeConfiguration()
                .getBasicTypeRegistry()
                .resolve(StandardBasicTypes.BOOLEAN);

        functionContributions.getFunctionRegistry().registerPattern(
                "fts_match",
                "(to_tsvector('english', coalesce(?1, '') || ' ' || coalesce(?2, '') || ' ' || coalesce(?3, '')) @@ plainto_tsquery('english', ?4))",
                booleanType
        );
    }
}
