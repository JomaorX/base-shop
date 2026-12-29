import type { FieldErrors, Path, UseFormRegister } from "react-hook-form";

export interface RegionCountry {
  iso_2: string;
  display_name?: string;
  name?: string;
}

export interface AddressValues {
  firstName: string;
  lastName: string;
  address: string;
  company: string;
  postalCode: string;
  city: string;
  country: string;
  province: string;
}

export interface CheckoutFormValues {
  email: string;
  phone: string;
  local: string;
  billingSameAsShipping: boolean;
  shipping: AddressValues;
  billing: AddressValues;
  quiereFactura: boolean;
  facturaNombre: string;
  facturaNif: string;
}

interface Props {
  prefix: "shipping" | "billing";
  register: UseFormRegister<CheckoutFormValues>;
  errors: FieldErrors<AddressValues>;
  countries: RegionCountry[];
  /** Para recoger en tienda: solo el nombre, o solo la dirección (la de la factura). */
  solo?: "nombre" | "direccion";
}

/** Nombre del país en español ("España", no "Spain"). */
export const nombrePais = (iso: string, alt?: string) => {
  try {
    return new Intl.DisplayNames(["es"], { type: "region" }).of(iso.toUpperCase()) ?? alt ?? iso;
  } catch {
    return alt ?? iso;
  }
};

const Campo = ({
  label,
  error,
  children,
  className = "",
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block text-sm font-medium">{label}</span>
    {children}
    <span className="error block">{error ?? ""}</span>
  </label>
);

export const AddressFields = ({ prefix, register, errors, countries, solo }: Props) => {
  const f = (name: keyof AddressValues) => `${prefix}.${name}` as Path<CheckoutFormValues>;
  const cls = (e?: unknown) => `campo ${e ? "campo-error" : ""}`;

  return (
    <div className="grid gap-x-4 sm:grid-cols-2">
      {solo !== "direccion" && <>
      <Campo label="Nombre" error={errors.firstName?.message}>
        <input autoComplete="given-name" {...register(f("firstName"))} className={cls(errors.firstName)} />
      </Campo>
      <Campo label="Apellidos" error={errors.lastName?.message}>
        <input autoComplete="family-name" {...register(f("lastName"))} className={cls(errors.lastName)} />
      </Campo>
      </>}
      {solo !== "nombre" && <>
      <Campo label="Dirección" error={errors.address?.message} className="sm:col-span-2">
        <input autoComplete="address-line1" placeholder="Calle, número, piso y puerta" {...register(f("address"))} className={cls(errors.address)} />
      </Campo>
      <Campo label="Código postal" error={errors.postalCode?.message}>
        <input autoComplete="postal-code" inputMode="numeric" maxLength={5} {...register(f("postalCode"))} className={cls(errors.postalCode)} />
      </Campo>
      <Campo label="Ciudad" error={errors.city?.message}>
        <input autoComplete="address-level2" {...register(f("city"))} className={cls(errors.city)} />
      </Campo>
      <Campo label="Provincia">
        <input autoComplete="address-level1" {...register(f("province"))} className="campo" />
      </Campo>
      {countries.length > 1 ? (
        <Campo label="País" error={errors.country?.message}>
          <select {...register(f("country"))} className={cls(errors.country)}>
            {countries.map((c) => (
              <option key={c.iso_2} value={c.iso_2}>
                {nombrePais(c.iso_2, c.display_name ?? c.name)}
              </option>
            ))}
          </select>
        </Campo>
      ) : (
        <Campo label="País">
          <input type="hidden" {...register(f("country"))} />
          <p className="campo flex items-center bg-fondo text-suave">{countries[0] ? nombrePais(countries[0].iso_2) : "España"}</p>
        </Campo>
      )}
      {!solo && <Campo label="Empresa (opcional)" className="sm:col-span-2">
        <input autoComplete="organization" {...register(f("company"))} className="campo" />
      </Campo>}
      </>}
    </div>
  );
};
