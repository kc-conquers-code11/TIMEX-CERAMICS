import React from "react";
import { ProductCategoriesManagerClient } from "@/components/admin/categories/ProductCategoriesManagerClient";

export const metadata = {
  title: "Product Categories | Timex Ceramic Admin",
  description: "Manage product collections, photos, links, and SEO metadata.",
};

export default function AdminProductCategoriesPage() {
  return <ProductCategoriesManagerClient />;
}
