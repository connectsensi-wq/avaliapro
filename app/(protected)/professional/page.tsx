import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import React from "react";
import ProfessionalDashboard from "./professionaldashboard";

const ProfessionalPage = async () => {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  return <ProfessionalDashboard />;
};

export default ProfessionalPage;
