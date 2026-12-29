import { cargarProfesional } from "@lib/profesional";
import { zodResolver } from "@hookform/resolvers/zod";
import { addShippingMethod, updateCartAddress } from "@lib/stores/cart";
import { cargarCliente } from "@lib/cuenta";
import type { LocalRecogida } from "@lib/recogida";
import { tienda } from "@tiendas";
import type { StoreCart } from "@medusajs/types";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  nombrePais,
  AddressFields,
  type AddressValues,
  type CheckoutFormValues,
  type RegionCountry,
} from "./AddressFields";

// Textos sin más: qué es obligatorio depende de si se envía o se recoge (ver superRefine).
const direccionSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  address: z.string(),
  company: z.string(),
  postalCode: z.string(),
  city: z.string(),
  country: z.string(),
  province: z.string(),
});

const OBLIGATORIOS: [keyof AddressValues, string][] = [
  ["firstName", "Escribe tu nombre"],
  ["lastName", "Escribe tus apellidos"],
  ["address", "Escribe la dirección"],
  ["postalCode", "Escribe el código postal"],
  ["city", "Escribe la ciudad"],
  ["country", "Elige el país"],
];

/** NIF, NIE o CIF español (comprobación de formato). */
const NIF = /^([0-9]{8}[A-Z]|[XYZ][0-9]{7}[A-Z]|[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J])$/;

const formSchema = z
  .object({
    email: z
      .string()
      .min(1, "Escribe tu email")
      .refine(
        (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
        "Ese email no parece correcto",
      ),
    phone: z.string().min(9, "Escribe un teléfono de contacto"),
    /** Opción de envío del local, o "" si se envía a casa. */
    local: z.string(),
    billingSameAsShipping: z.boolean(),
    shipping: direccionSchema,
    billing: direccionSchema,
    quiereFactura: z.boolean(),
    facturaNombre: z.string(),
    facturaNif: z.string(),
  })
  .superRefine(({ billingSameAsShipping, billing, shipping, local, quiereFactura, facturaNombre, facturaNif }, ctx) => {
    // Para recogerlo solo hace falta el nombre; para enviarlo, la dirección entera.
    for (const [campo, message] of local ? OBLIGATORIOS.slice(0, 2) : OBLIGATORIOS)
      if (!shipping[campo].trim()) ctx.addIssue({ code: "custom", path: ["shipping", campo], message });
    if (!local && shipping.postalCode.trim()) {
      if (!/^\d{5}$/.test(shipping.postalCode)) ctx.addIssue({ code: "custom", path: ["shipping", "postalCode"], message: "El código postal tiene 5 cifras" });
      else if (tienda.envios.zonasExcluidas.some((z) => shipping.postalCode.startsWith(z)))
        ctx.addIssue({ code: "custom", path: ["shipping", "postalCode"], message: tienda.envios.textoExclusion });
    }
    if (quiereFactura) {
      if (!facturaNombre.trim()) ctx.addIssue({ code: "custom", path: ["facturaNombre"], message: "Escribe el nombre o la razón social" });
      if (!NIF.test(facturaNif.toUpperCase().replace(/[\s-]/g, "")))
        ctx.addIssue({ code: "custom", path: ["facturaNif"], message: "Ese NIF no parece correcto" });
    }
    // Al recogerlo, la dirección solo hace falta si pide factura con NIF.
    if (local ? !quiereFactura : billingSameAsShipping) return;

    for (const [field, message] of local ? OBLIGATORIOS.slice(2) : OBLIGATORIOS) {
      if (!billing[field].trim()) {
        ctx.addIssue({ code: "custom", path: ["billing", field], message });
      }
    }
  });

const EMPTY_ADDRESS: AddressValues = {
  firstName: "",
  lastName: "",
  address: "",
  company: "",
  postalCode: "",
  city: "",
  country: "",
  province: "",
};

function mapAddress(
  addr?: StoreCart["shipping_address"] | null,
): AddressValues {
  return {
    firstName: addr?.first_name ?? "",
    lastName: addr?.last_name ?? "",
    address: addr?.address_1 ?? "",
    company: addr?.company ?? "",
    postalCode: addr?.postal_code ?? "",
    city: addr?.city ?? "",
    country: addr?.country_code ?? "",
    province: addr?.province ?? "",
  };
}

function areSameAddress(
  a?: StoreCart["shipping_address"] | null,
  b?: StoreCart["billing_address"] | null,
): boolean {
  if (!a || !b) return false;
  return (
    a.first_name === b.first_name &&
    a.last_name === b.last_name &&
    a.address_1 === b.address_1 &&
    a.postal_code === b.postal_code &&
    a.city === b.city
  );
}

interface ShippingAddressStepProps {
  cart: StoreCart | null;
  countries: RegionCountry[];
  countryCode: string;
  locales: LocalRecogida[];
  /** El local que lleva la cesta, si se recoge. */
  local?: LocalRecogida;
  mode: "edit" | "read";
  onContinue?: (recogida: boolean) => void;
  onEdit?: () => void;
}

const CheckCircle = () => (
  <span className="inline-flex items-center justify-center w-5 h-5 bg-acento rounded-full shrink-0">
    <svg
      className="w-3 h-3 text-white"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 6l3 3 5-5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

const ReadOnlyView = ({
  cart,
  local,
  onEdit,
}: {
  cart: StoreCart;
  local?: LocalRecogida;
  onEdit?: () => void;
}) => {
  const shipping = cart.shipping_address;
  const billing = cart.billing_address;
  const conFactura = Boolean((cart.metadata as any)?.facturacion?.nif);
  const isBillingSame = areSameAddress(shipping, billing);

  const shippingLines = [
    shipping?.first_name && shipping?.last_name
      ? `${shipping.first_name} ${shipping.last_name}`
      : null,
    shipping?.address_1 ?? null,
    shipping?.postal_code && shipping?.city
      ? `${shipping.postal_code}, ${shipping.city}`
      : null,
    shipping?.country_code ? nombrePais(shipping.country_code) : null,
  ].filter(Boolean) as string[];

  const billingLines = isBillingSame
    ? null
    : [
        billing?.first_name && billing?.last_name
          ? `${billing.first_name} ${billing.last_name}`
          : null,
        billing?.address_1 ?? null,
        billing?.postal_code && billing?.city
          ? `${billing.postal_code}, ${billing.city}`
          : null,
        billing?.country_code ? nombrePais(billing.country_code) : null,
      ].filter(Boolean) as string[];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="paso-titulo flex items-center gap-2">
          {local ? "Recogida" : "Envío"}
          <CheckCircle />
        </h2>
        <button
          type="button"
          onClick={onEdit}
          className="text-sm underline"
        >
          Cambiar
        </button>
      </div>

      <div className="grid gap-6 text-[15px] sm:grid-cols-3">
        <div>
          <p className="font-medium mb-2">{local ? "Lo recoge" : "Dirección de envío"}</p>
          {(local ? shippingLines.slice(0, 1) : shippingLines).map((line, i) => (
            <p key={i} className="text-suave">
              {line}
            </p>
          ))}
        </div>

        <div>
          <p className="font-medium mb-2">Contacto</p>
          {cart.email && <p className="text-suave">{cart.email}</p>}
        </div>

        {(!local || conFactura) && <div>
          <p className="font-medium mb-2">Facturación</p>
          {isBillingSame ? (
            <p className="text-suave">
              La misma que la de envío.
            </p>
          ) : (
            billingLines?.map((line, i) => (
              <p key={i} className="text-suave">
                {line}
              </p>
            ))
          )}
        </div>}
      </div>
    </div>
  );
};

export const ShippingAddressStep = ({
  cart,
  countries,
  countryCode,
  locales,
  local: localCesta,
  mode,
  onContinue,
  onEdit,
}: ShippingAddressStepProps) => {
  const [submitError, setSubmitError] = useState("");
  const cartInitialized = useRef(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      phone: "",
      local: "",
      billingSameAsShipping: true,
      shipping: { ...EMPTY_ADDRESS, country: countryCode },
      billing: { ...EMPTY_ADDRESS, country: countryCode },
      quiereFactura: false,
      facturaNombre: "",
      facturaNif: "",
    },
  });

  // Populate form from saved cart address on first load / after refresh
  useEffect(() => {
    if (!cart || cartInitialized.current) return;
    cartInitialized.current = true;

    const shipping = cart.shipping_address;
    if (!shipping?.first_name) {
      // Sin dirección en la cesta: si tiene cuenta, rellenamos con sus datos y su dirección guardada.
      Promise.all([cargarCliente(), cargarProfesional()]).then(([c, pro]) => {
        if (!c) return;
        const a = c.addresses?.find((x) => x.is_default_shipping) ?? c.addresses?.[0];
        reset({
          email: c.email ?? "",
          phone: a?.phone ?? c.phone ?? "",
          local: "",
          billingSameAsShipping: true,
          shipping: a ? mapAddress(a as any) : { ...EMPTY_ADDRESS, firstName: c.first_name ?? "", lastName: c.last_name ?? "", country: countryCode },
          billing: a ? mapAddress(a as any) : { ...EMPTY_ADDRESS, country: countryCode },
          // Un profesional lleva siempre factura con los datos de su negocio.
          quiereFactura: pro?.estado === "aprobada",
          facturaNombre: pro?.estado === "aprobada" ? (pro.negocio ?? "") : "",
          facturaNif: pro?.estado === "aprobada" ? (pro.nif ?? "") : "",
        });
      });
      return;
    }

    const billing = cart.billing_address;
    const billingSame =
      !billing?.first_name || areSameAddress(shipping, billing);

    const f = (cart.metadata as any)?.facturacion as { nif?: string; nombre?: string } | undefined;
    // Si se recoge, la dirección de la cesta es la del local: no es la casa del cliente.
    const soloNombre = { ...EMPTY_ADDRESS, firstName: shipping.first_name ?? "", lastName: shipping.last_name ?? "", country: countryCode };
    reset({
      email: cart.email ?? "",
      phone: shipping.phone ?? "",
      local: localCesta?.opcion ?? "",
      billingSameAsShipping: localCesta ? true : billingSame,
      shipping: localCesta ? soloNombre : mapAddress(shipping),
      billing: localCesta ? { ...soloNombre, ...(billing?.address_1 ? mapAddress(billing) : {}) } : billingSame ? mapAddress(shipping) : mapAddress(billing),
      quiereFactura: Boolean(f?.nif),
      facturaNombre: f?.nombre ?? "",
      facturaNif: f?.nif ?? "",
    });
  }, [cart, reset]);

  const billingSameAsShipping = watch("billingSameAsShipping");
  const quiereFactura = watch("quiereFactura");
  const local = watch("local");

  const onSubmit = async (data: CheckoutFormValues) => {
    setSubmitError("");
    const facturacion = data.quiereFactura
      ? { nombre: data.facturaNombre.trim(), nif: data.facturaNif.toUpperCase().replace(/[\s-]/g, "") }
      : null;
    const elegido = locales.find((l) => l.opcion === data.local);
    if (data.local && !elegido) {
      // Ese local ha dejado de ofrecerse mientras compraba.
      setValue("local", "");
      setSubmitError("Ya no se puede recoger en ese local. Elige otro o el envío a casa.");
      return;
    }
    try {
      if (elegido) {
        const quien = { first_name: data.shipping.firstName, last_name: data.shipping.lastName, phone: data.phone };
        const enLocal = { ...quien, company: `Recogida en ${elegido.nombre}`, address_1: elegido.direccion, postal_code: elegido.cp, city: elegido.ciudad, country_code: countryCode };
        await updateCartAddress({
          email: data.email,
          shipping_address: enLocal,
          billing_address: data.quiereFactura
            ? { ...quien, address_1: data.billing.address, postal_code: data.billing.postalCode, city: data.billing.city, country_code: data.billing.country, province: data.billing.province || undefined }
            : { ...quien, country_code: countryCode },
          facturacion,
        });
        await addShippingMethod(elegido.opcion);
        onContinue?.(true);
        return;
      }
      const shippingAddress = {
        first_name: data.shipping.firstName,
        last_name: data.shipping.lastName,
        address_1: data.shipping.address,
        company: data.shipping.company || undefined,
        postal_code: data.shipping.postalCode,
        city: data.shipping.city,
        country_code: data.shipping.country,
        province: data.shipping.province || undefined,
        phone: data.phone || undefined,
      };

      await updateCartAddress({
        email: data.email,
        shipping_address: shippingAddress,
        billing_address: data.billingSameAsShipping
          ? shippingAddress
          : {
              first_name: data.billing.firstName,
              last_name: data.billing.lastName,
              address_1: data.billing.address,
              company: data.billing.company || undefined,
              postal_code: data.billing.postalCode,
              city: data.billing.city,
              country_code: data.billing.country,
              province: data.billing.province || undefined,
            },
        facturacion,
      });

      onContinue?.(false);
    } catch (error) {
      console.error("Failed to update shipping address:", error);
      setSubmitError("No se pudo guardar la dirección. Inténtalo de nuevo.");
    }
  };

  if (mode === "read" && cart) {
    return <ReadOnlyView cart={cart} local={localCesta} onEdit={onEdit} />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <h2 className="paso-titulo mb-6">1. {locales.length ? "Cómo lo quieres" : "Envío"}</h2>

      {locales.length > 0 && (
        <fieldset className="mb-7">
          <legend className="sr-only">Envío o recogida</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { titulo: "Envío a casa", texto: "Con seguimiento", recoge: false },
              { titulo: "Recogerlo en tienda", texto: "Gratis", recoge: true },
            ].map((o) => {
              const marcado = Boolean(local) === o.recoge;
              return (
                <label key={o.titulo} className={`flex cursor-pointer items-center gap-3 rounded-md border bg-superficie px-4 py-4 ${marcado ? "border-tinta" : "border-linea hover:border-suave"}`}>
                  <input type="radio" name="como" checked={marcado} onChange={() => setValue("local", o.recoge ? locales[0]!.opcion : "")} className="h-5 w-5 accent-[var(--t-tinta)]" />
                  <span>
                    <span className="block font-semibold">{o.titulo}</span>
                    <span className="block text-sm text-suave">{o.texto}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {local && (
            <div role="radiogroup" aria-label="Dónde lo recoges" className="mt-3 divide-y divide-linea rounded-md border border-linea bg-superficie">
              {locales.map((l) => (
                <label key={l.id} className="flex cursor-pointer items-start gap-3 px-4 py-4">
                  <input type="radio" value={l.opcion} {...register("local")} className="mt-0.5 h-5 w-5 accent-[var(--t-tinta)]" />
                  <span className="text-[15px]">
                    <span className="block font-semibold">{l.nombre}</span>
                    <span className="block text-suave">{l.direccion}, {l.cp} {l.ciudad}</span>
                    {l.horario && <span className="block text-suave">{l.horario}</span>}
                  </span>
                </label>
              ))}
              <p className="px-4 py-3 text-sm text-suave">Te avisamos por email cuando puedas pasar a por él.</p>
            </div>
          )}
        </fieldset>
      )}

      <div className="space-y-4">
        <AddressFields
          prefix="shipping"
          register={register}
          errors={errors.shipping ?? {}}
          countries={countries}
          solo={local ? "nombre" : undefined}
        />

        {/* Billing same as shipping */}
        {!local && <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            {...register("billingSameAsShipping")}
            className="h-5 w-5 accent-[var(--t-tinta)]"
          />
          <span className="text-[15px]">Usar la misma dirección para la factura</span>
        </label>}

        {/* Email / Teléfono */}
        <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Email</span>
            <input type="email" autoComplete="email" {...register("email")} className={`campo ${errors.email ? "campo-error" : ""}`} />
            <span className={`mt-1 block min-h-4 text-xs ${errors.email ? "text-red-700" : "text-suave"}`}>
              {errors.email?.message ?? "Para la confirmación. Si no terminas el pedido, te recordamos la cesta una sola vez."}
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Teléfono</span>
            <input type="tel" autoComplete="tel" {...register("phone")} className={`campo ${errors.phone ? "campo-error" : ""}`} />
            <span className={`mt-1 block min-h-4 text-xs ${errors.phone ? "text-red-700" : "text-suave"}`}>{errors.phone?.message ?? (local ? "Por si hay algo que avisarte." : "Solo para el transportista.")}</span>
          </label>
        </div>

        {/* Billing address section */}
        {!local && !billingSameAsShipping && (
          <div className="pt-4 border-t border-gray-200">
            <h3 className="text-lg font-semibold mb-4">Dirección de facturación</h3>
            <AddressFields
              prefix="billing"
              register={register}
              errors={errors.billing ?? {}}
              countries={countries}
            />
          </div>
        )}

        {/* Factura con NIF */}
        <div className="rounded-md border border-linea">
          <label className="flex cursor-pointer select-none items-center gap-2 px-4 py-3.5">
            <input type="checkbox" {...register("quiereFactura")} className="h-5 w-5 accent-[var(--t-tinta)]" />
            <span className="text-[15px]">Necesito factura con NIF (empresa o autónomo)</span>
          </label>
          {quiereFactura && (
            <div className="grid gap-x-4 px-4 pb-2 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Nombre o razón social</span>
                <input autoComplete="organization" {...register("facturaNombre")} className={`campo ${errors.facturaNombre ? "campo-error" : ""}`} />
                <span className="error block">{errors.facturaNombre?.message ?? ""}</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">NIF / CIF</span>
                <input {...register("facturaNif")} className={`campo uppercase ${errors.facturaNif ? "campo-error" : ""}`} />
                <span className={`mt-1 block min-h-4 text-xs ${errors.facturaNif ? "text-red-700" : "text-suave"}`}>
                  {errors.facturaNif?.message ?? (local ? "Tal como salga en la factura." : "La factura irá a la dirección de facturación.")}
                </span>
              </label>
              {local && (
                <div className="sm:col-span-2">
                  <AddressFields prefix="billing" register={register} errors={errors.billing ?? {}} countries={countries} solo="direccion" />
                </div>
              )}
            </div>
          )}
        </div>

        {submitError && (
          <p className="text-sm text-red-700">{submitError}</p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-oscuro"
        >
          {isSubmitting ? "Guardando…" : "Continuar"}
        </button>
      </div>
    </form>
  );
};
